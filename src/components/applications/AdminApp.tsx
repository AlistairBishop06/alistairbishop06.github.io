import { useEffect, useRef, useState, type FormEvent } from 'react';
import { adminSections, readSection, type Field } from '../../data/adminSchema';
import { useGitHubRepositories } from '../../hooks/useGitHubRepositories';
import { IconGlyph } from '../common/IconGlyph';
import './AdminApp.css';

interface Snapshot {
  content: Record<string, unknown>;
  revision: string;
  changed?: boolean;
}

class AdminError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

async function adminRequest<T>(route: string, method: string, token?: string, body?: unknown): Promise<T> {
  const response = await fetch(`/__portfolio_admin/${route}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new AdminError(response.status, result?.error || 'Could not reach the local Admin server.');
  return result as T;
}

function emptyValue(field: Field): unknown {
  if (field.kind === 'text') return '';
  if (field.kind === 'checkbox') return false;
  if (field.kind === 'select') return field.options[0]?.value || '';
  if (field.kind === 'list') return [];
  return Object.fromEntries(Object.entries(field.fields).filter(([, child]) => !child.optional).map(([key, child]) => [key, emptyValue(child)]));
}

function rowName(item: unknown, fallback: string) {
  const row = item as Record<string, unknown>;
  const name = row.title || row.name || row.qualification || row.role || row.label || row.repository;
  return typeof name === 'string' ? name : fallback;
}

function FieldEditor({ field, value, change, root = false }: {
  field: Field;
  value: unknown;
  change: (value: unknown) => void;
  root?: boolean;
}) {
  if (field.kind === 'text') {
    const input = typeof value === 'string' ? value : '';
    return <label className="admin-field">
      <span>{field.label}</span>
      {field.multiline
        ? <textarea rows={3} value={input} onChange={event => change(event.target.value)} />
        : <input value={input} readOnly={field.locked} list={field.format === 'repository' ? 'admin-repo-options' : undefined}
            onChange={event => change(event.target.value)} />}
    </label>;
  }
  if (field.kind === 'checkbox') {
    return <label className="admin-check"><input type="checkbox" checked={value === true} onChange={event => change(event.target.checked)} />{field.label}</label>;
  }
  if (field.kind === 'select') {
    return <label className="admin-field"><span>{field.label}</span>
      <select value={typeof value === 'string' ? value : ''} onChange={event => change(event.target.value)}>
        {field.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>;
  }

  const optionalToggle = field.optional && <label className="admin-check">
    <input type="checkbox" checked={value !== undefined} onChange={event => change(event.target.checked ? emptyValue(field) : undefined)} />
    {field.label}
  </label>;
  if (field.optional && value === undefined) return optionalToggle;

  if (field.kind === 'object') {
    const record = (value ?? {}) as Record<string, unknown>;
    const children = Object.entries(field.fields).map(([key, child]) => <FieldEditor key={key} field={child} value={record[key]}
      change={next => change({ ...record, [key]: next })} />);
    return root ? <div className="admin-fields">{children}</div> : <fieldset className="admin-fields">
      <legend>{optionalToggle || field.label}</legend>{children}
    </fieldset>;
  }

  const items = Array.isArray(value) ? value : [];
  const replace = (index: number, next: unknown) => change(items.map((item, i) => index === i ? next : item));
  const move = (index: number, direction: number) => {
    const next = [...items];
    const target = index + direction;
    [next[index], next[target]] = [next[target], next[index]];
    change(next);
  };
  return <fieldset className="admin-list">
    <legend>{optionalToggle || field.label}</legend>
    {items.map((item, index) => {
      const actions = !field.fixed && <div className="admin-row-actions">
        <button type="button" aria-label={`Move ${field.item.label.toLowerCase()} ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
        <button type="button" aria-label={`Move ${field.item.label.toLowerCase()} ${index + 1} down`} disabled={index === items.length - 1} onClick={() => move(index, 1)}>↓</button>
        <button type="button" onClick={() => change(items.filter((_, i) => i !== index))}>Remove</button>
      </div>;
      const editor = <FieldEditor field={field.item} value={item} root change={next => replace(index, next)} />;
      return field.item.kind === 'object'
        ? <details className="admin-object-row" key={index}>
            <summary>{rowName(item, `${field.item.label} ${index + 1}`)}</summary>
            {editor}{actions}
          </details>
        : <div className="admin-simple-row" key={index}>{editor}{actions}</div>;
    })}
    {!items.length && <p className="admin-empty">No entries.</p>}
    {!field.fixed && <button type="button" onClick={() => change([...items, emptyValue(field.item)])}>Add {field.item.label.toLowerCase()}</button>}
  </fieldset>;
}

function RepositorySuggestions() {
  const { repos } = useGitHubRepositories();
  return <datalist id="admin-repo-options">
    {repos.map(repo => <option key={repo.id} value={repo.name}>{repo.fork ? 'Fork' : repo.description}</option>)}
  </datalist>;
}

export default function AdminApp() {
  const [token, setToken] = useState('');
  const tokenRef = useRef('');
  const [password, setPassword] = useState('');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [active, setActive] = useState('profile');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [needsReload, setNeedsReload] = useState(false);
  const [conflict, setConflict] = useState(false);
  const section = adminSections.find(item => item.id === active)!;
  const dirtySections = snapshot ? adminSections.filter(({ id }) => JSON.stringify(draft[id]) !== JSON.stringify(snapshot.content[id])) : [];

  useEffect(() => () => {
    if (tokenRef.current) void fetch('/__portfolio_admin/logout', {
      method: 'POST', headers: { Authorization: `Bearer ${tokenRef.current}` }, keepalive: true,
    }).catch(() => {});
  }, []);

  const setSession = (next: string) => {
    tokenRef.current = next;
    setToken(next);
  };
  const load = async (session: string) => {
    const current = await adminRequest<Snapshot>('content', 'GET', session);
    setSnapshot(current);
    setDraft(current.content);
    setConflict(false);
  };
  const report = (reason: unknown) => {
    if (reason instanceof AdminError) {
      if (reason.status === 401) setSession('');
      if (reason.status === 409) setConflict(true);
    }
    setError(reason instanceof Error ? reason.message : 'The request failed.');
  };
  const login = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setPassword('');
    try {
      const session = await adminRequest<{ token: string }>('login', 'POST', undefined, { password });
      if (!snapshot) await load(session.token);
      setSession(session.token);
    } catch (reason) { report(reason); }
    finally { setBusy(false); }
  };
  const save = async () => {
    if (!snapshot || !dirtySections.length) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const changes = Object.fromEntries(dirtySections.map(item => {
        try { return [item.id, readSection(item, draft[item.id], snapshot.content[item.id])]; }
        catch (reason) {
          setActive(item.id);
          throw reason;
        }
      }));
      const saved = await adminRequest<Snapshot>('content', 'PUT', token, { changes, revision: snapshot.revision });
      setSnapshot(saved);
      setDraft(saved.content);
      setNeedsReload(value => value || Boolean(saved.changed));
      setNotice(saved.changed ? 'Saved to the repository. Reload the desktop to preview your changes.' : 'No file changes needed.');
    } catch (reason) { report(reason); }
    finally { setBusy(false); }
  };
  const reloadFromDisk = async () => {
    if (dirtySections.length && !window.confirm('Discard your unsaved edits and reload from disk?')) return;
    setError('');
    setNotice('');
    setBusy(true);
    try { await load(token); }
    catch (reason) { report(reason); }
    finally { setBusy(false); }
  };
  const logout = async () => {
    if (dirtySections.length && !window.confirm('Discard your unsaved edits and sign out?')) return;
    setBusy(true);
    try { await adminRequest('logout', 'POST', token); }
    catch (reason) {
      report(reason);
      if (!(reason instanceof AdminError && reason.status === 401)) return;
    } finally { setBusy(false); }
    setSession('');
    setSnapshot(null);
    setDraft({});
    setError('');
    setNotice('');
  };

  if (!token || !snapshot) return <div className="admin-app app-fill">
    <form className="admin-login" onSubmit={login}>
      <IconGlyph name="control" size={44} />
      <div><h1>Portfolio Admin</h1><p>Enter your local admin password.</p></div>
      <label className="admin-field"><span>Password</span><input autoFocus type="password" autoComplete="current-password" required
        value={password} maxLength={256} onChange={event => setPassword(event.target.value)} /></label>
      {error && <p className="admin-error" role="alert">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
    </form>
  </div>;

  return <div className="admin-app app-fill">
    <header className="admin-heading"><IconGlyph name="control" size={34} /><h1>Portfolio Admin</h1><button type="button" disabled={busy} onClick={logout}>Sign out</button></header>
    <div className="admin-layout">
      <nav aria-label="Content sections">
        {adminSections.map(item => <button key={item.id} type="button" aria-current={active === item.id ? 'page' : undefined}
          onClick={() => setActive(item.id)}>{item.title}{dirtySections.some(dirty => dirty.id === item.id) ? ' *' : ''}</button>)}
      </nav>
      <section className="admin-section" key={section.id}>
        <h2>{section.title}</h2>
        <p>{section.description}</p>
        <fieldset className="admin-editable" disabled={busy}>
          <FieldEditor field={section.field} value={draft[section.id]} root change={value => setDraft(current => ({ ...current, [section.id]: value }))} />
        </fieldset>
      </section>
      <RepositorySuggestions />
    </div>
    <footer className="admin-footer">
      {error && <p className="admin-error" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <div>
        <span>{dirtySections.length ? `${dirtySections.length} section(s) with unsaved changes` : ''}</span>
        {conflict && <button type="button" disabled={busy} onClick={reloadFromDisk}>Reload from disk</button>}
        {needsReload && <button type="button" disabled={busy || Boolean(dirtySections.length)} onClick={() => window.location.reload()}>Reload desktop</button>}
        <button type="button" className="admin-primary" disabled={busy || !dirtySections.length || conflict} onClick={save}>{busy ? 'Working...' : 'Save changes'}</button>
      </div>
    </footer>
  </div>;
}
