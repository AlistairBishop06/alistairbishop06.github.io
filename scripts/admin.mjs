import { readFile, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { createCredential, startAdmin } from './admin-server.mjs';

const authFile = new URL('../.env.portfolio-admin', import.meta.url);

async function getCredential() {
  try {
    const credential = JSON.parse(await readFile(authFile, 'utf8'));
    if (!/^[a-f\d]{64}$/.test(credential.salt) || !/^[a-f\d]{128}$/.test(credential.hash)) {
      throw new Error('Invalid Admin credential file.');
    }
    return credential;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (!process.stdin.isTTY) throw new Error('Run npm run admin in an interactive terminal to set the password.');
  const output = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
  const terminal = createInterface({ input: process.stdin, output, terminal: true });
  const ask = async label => {
    process.stdout.write(label);
    try { return await terminal.question(''); }
    finally { process.stdout.write('\n'); }
  };
  try {
    console.log('Set the password for the local Portfolio Admin.');
    const password = await ask('Password: ');
    if (password.length < 12 || password.length > 256) throw new Error('Use a password between 12 and 256 characters.');
    if (password !== await ask('Confirm password: ')) throw new Error('The passwords did not match. Run npm run admin to try again.');
    const credential = await createCredential(password);
    await writeFile(authFile, JSON.stringify(credential) + '\n', { flag: 'wx', mode: 0o600 });
    return credential;
  } finally { terminal.close(); }
}

try {
  const server = await startAdmin(await getCredential());
  server.printUrls();
  console.log('Open the local URL, then launch Admin from the desktop.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
