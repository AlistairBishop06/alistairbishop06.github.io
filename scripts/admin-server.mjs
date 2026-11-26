import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual, promisify } from 'node:util';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const contentFile = join(root, 'src', 'data', 'portfolio-overrides.json');
const notesFile = join(root, 'public', 'documents', 'project-notes.md');
const hashPassword = promisify(scrypt);
const scryptOptions = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const requestLimit = 512 * 1024;
const sessionLifetime = 30 * 60 * 1000;
const lockoutTime = 30_000;

export async function createCredential(password) {
  const salt = randomBytes(32).toString('hex');
  const hash = await hashPassword(password, Buffer.from(salt, 'hex'), 64, scryptOptions);
  return { salt, hash: hash.toString('hex') };
}

function send(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(body));
}

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJson(request) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new RequestError(415, 'Expected a JSON request.');
  }
  if (Number(request.headers['content-length']) > requestLimit) throw new RequestError(413, 'The request is too large.');
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > requestLimit) throw new RequestError(413, 'The request is too large.');
    chunks.push(chunk);
  }
  try {
    const result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error();
    return result;
  } catch { throw new RequestError(400, 'Invalid JSON request.'); }
}

function revisionOf(source) {
  return createHash('sha256').update(source).digest('hex');
}

async function readOverrides() {
  const source = await readFile(contentFile, 'utf8');
  const overrides = JSON.parse(source);
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) {
    throw new Error('Portfolio overrides must be a JSON object.');
  }
  return { overrides, revision: revisionOf(source) };
}

async function writeOverrides(overrides) {
  const source = JSON.stringify(overrides, null, 2) + '\n';
  if (Buffer.byteLength(source) > requestLimit) throw new RequestError(413, 'The saved content is too large.');
  const temp = join(dirname(contentFile), `.${basename(contentFile)}.${randomBytes(12).toString('hex')}.tmp`);
  try {
    await writeFile(temp, source, { flag: 'wx' });
    await rename(temp, contentFile);
    return revisionOf(source);
  } finally {
    await rm(temp, { force: true });
  }
}

function adminPlugin(credential, origin) {
  const expectedHost = new URL(origin).host;
  const salt = Buffer.from(credential.salt, 'hex');
  const expectedHash = Buffer.from(credential.hash, 'hex');
  let session;
  let attempts = 0;
  let nextAttempt = 0;
  let checking = false;
  let saving = false;

  return {
    name: 'local-portfolio-admin',
    handleHotUpdate({ file }) {
      if (resolve(file) === contentFile) return [];
    },
    configureServer(server) {
      async function loadDefaults() {
        const { adminDefaults } = await server.ssrLoadModule('/src/data/adminDefaults.ts');
        const notes = await readFile(notesFile, 'utf8').catch(error => {
          if (error.code === 'ENOENT') return '';
          throw error;
        });
        return { ...adminDefaults, notes };
      }

      async function handle(request, response, route) {
        const method = request.method;
        if (request.socket.remoteAddress !== '127.0.0.1' || request.headers.host !== expectedHost
          || (method !== 'GET' && request.headers.origin !== origin)) {
          throw new RequestError(403, 'Open Admin at the local address printed in the terminal.');
        }
        if (route === '/login' && method === 'POST') {
          if (Date.now() < nextAttempt || checking) throw new RequestError(429, 'Wait a moment before trying again.');
          const { password } = await readJson(request);
          if (typeof password !== 'string' || password.length < 1 || password.length > 256) throw new RequestError(400, 'Enter a password.');
          if (Date.now() < nextAttempt || checking) throw new RequestError(429, 'Wait a moment before trying again.');
          checking = true;
          try {
            const actualHash = await hashPassword(password, salt, 64, scryptOptions);
            if (!timingSafeEqual(actualHash, expectedHash)) {
              attempts += 1;
              if (attempts >= 5) {
                attempts = 0;
                nextAttempt = Date.now() + lockoutTime;
              }
              throw new RequestError(401, 'Incorrect password.');
            }
            attempts = 0;
            session = { token: randomBytes(32).toString('hex'), expires: Date.now() + sessionLifetime };
            return send(response, 200, { token: session.token });
          } finally { checking = false; }
        }
        if (!session || session.expires < Date.now() || request.headers.authorization !== `Bearer ${session.token}`) {
          throw new RequestError(401, 'Sign in to Portfolio Admin.');
        }
        session.expires = Date.now() + sessionLifetime;
        if (route === '/logout' && method === 'POST') {
          session = undefined;
          return send(response, 200, {});
        }
        if (route !== '/content') throw new RequestError(404, 'Admin endpoint not found.');
        if (method === 'GET') {
          const [defaults, { overrides, revision }] = await Promise.all([loadDefaults(), readOverrides()]);
          return send(response, 200, { content: { ...defaults, ...overrides }, revision });
        }
        if (method !== 'PUT') throw new RequestError(405, 'This method is not supported.');
        const { changes, revision } = await readJson(request);
        if (!changes || typeof changes !== 'object' || Array.isArray(changes)
          || !Object.keys(changes).length || typeof revision !== 'string') {
          throw new RequestError(400, 'Send the edited sections and their revision.');
        }
        if (saving) throw new RequestError(409, 'Another save is in progress. Try again.');
        saving = true;
        try {
          const [defaults, { overrides, revision: currentRevision }, { adminSections, readSection }] = await Promise.all([
            loadDefaults(), readOverrides(), server.ssrLoadModule('/src/data/adminSchema.ts'),
          ]);
          if (currentRevision !== revision) throw new RequestError(409, 'Content changed on disk. Reload Admin before saving again.');

          const next = { ...overrides };
          const content = { ...defaults, ...overrides };
          for (const [key, value] of Object.entries(changes)) {
            const section = adminSections.find(item => item.id === key);
            if (!section) throw new RequestError(400, 'Unknown portfolio section.');
            let clean;
            try { clean = readSection(section, value, defaults[key]); }
            catch (error) { throw new RequestError(400, error.message); }
            if (isDeepStrictEqual(clean, defaults[key])) delete next[key];
            else next[key] = clean;
            content[key] = clean;
          }
          if ((await readOverrides()).revision !== revision) throw new RequestError(409, 'Content changed on disk. Reload Admin before saving again.');
          if (session?.token !== request.headers.authorization?.slice(7)) throw new RequestError(401, 'Sign in again before saving.');
          const changed = !isDeepStrictEqual(overrides, next);
          const savedRevision = changed ? await writeOverrides(next) : revision;
          return send(response, 200, { content, revision: savedRevision, changed });
        } finally { saving = false; }
      }

      server.middlewares.use((request, response, next) => {
        const path = request.url?.split('?')[0];
        if (!path?.startsWith('/__portfolio_admin/')) return next();
        void handle(request, response, path.slice('/__portfolio_admin'.length)).catch(error => {
          if (error instanceof RequestError) return send(response, error.status, { error: error.message });
          server.config.logger.error(`Portfolio Admin: ${error.message}`);
          return send(response, 500, { error: 'Could not read or save the portfolio files. Check the terminal for details.' });
        });
      });
    },
  };
}

export async function startAdmin(credential, port = 5174) {
  const host = '127.0.0.1';
  const server = await createServer({
    root,
    plugins: [adminPlugin(credential, `http://${host}:${port}`)],
    define: { __PORTFOLIO_ADMIN__: true },
    server: {
      host, port, strictPort: true, cors: false,
      headers: { 'X-Frame-Options': 'SAMEORIGIN' },
      watch: { ignored: ['**/.portfolio-overrides.json.*.tmp'] },
    },
  });
  try {
    await server.listen();
    return server;
  } catch (error) {
    await server.close();
    throw error;
  }
}
