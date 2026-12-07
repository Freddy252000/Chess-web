import { FormEvent, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApi } from '../lib/useApi';
import { Async, Avatar, Badge, Card, Empty, Field, Icon, Modal, SearchBox, Tabs, useAction, useToast } from '../lib/ui';
import type { Account, Role } from '../lib/types';
import { ActivityList } from './Dashboard';

/** every login – admin can see and reset any password */
export function AccountsPage() {
  const accounts = useApi(api.getAccounts);
  const [role, setRole] = useState<'all' | Role>('all');
  const [q, setQ] = useState('');
  const [reset, setReset] = useState<Account | null>(null);
  const [showAll, setShowAll] = useState(false);
  const list = useMemo(() => (accounts.data ?? []).filter(a => (role === 'all' || a.role === role) &&
    (!q || `${a.name} ${a.username} ${a.refId}`.toLowerCase().includes(q.toLowerCase()))), [accounts.data, role, q]);
  const link = (a: Account) => (a.role === 'student' ? `/admin/students/${a.refId}` : a.role === 'staff' ? `/admin/staff/${a.refId}` : null);

  return (
    <>
      <div className="page-head"><div><h2>Logins & passwords</h2><p>Accounts for the admin panel, student portal and mobile app. Usernames are changed on the student / staff profile.</p></div>
        <button className="btn" onClick={() => setShowAll(v => !v)}><Icon name="eye" size={14} />{showAll ? 'Hide passwords' : 'Show all passwords'}</button></div>
      <div className="toolbar">
        <Tabs tabs={[{ key: 'all', label: 'All' }, { key: 'admin', label: 'Admins' }, { key: 'staff', label: 'Staff' }, { key: 'student', label: 'Students' }]} value={role} onChange={setRole} />
        <SearchBox value={q} onChange={setQ} placeholder="Search accounts…" />
      </div>
      <Card pad={false}>
        <Async state={accounts}>
          {() => !list.length ? <Empty icon="key" title="No accounts" /> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Name</th><th>Username</th><th>Password</th><th>Role</th><th>Status</th><th /></tr></thead>
              <tbody>{list.map(a => {
                const to = link(a);
                return (
                  <tr key={a.refId}>
                    <td><div className="person"><Avatar name={a.name} size={32} /><div>{to ? <Link to={to}><strong>{a.name}</strong></Link> : <strong>{a.name}</strong>}<span>{a.refId}</span></div></div></td>
                    <td><code>{a.username}</code></td><td><PasswordCell account={a} showAll={showAll} onReset={() => setReset(a)} /></td><td><Badge>{a.role}</Badge></td><td><Badge>{a.status}</Badge></td>
                    <td className="actions"><button className="btn btn-sm" onClick={() => setReset(a)}><Icon name="key" size={14} />Reset password</button></td>
                  </tr>
                );
              })}</tbody>
            </table></div>
          )}
        </Async>
      </Card>
      {reset && <ResetModal account={reset} onClose={() => { setReset(null); accounts.reload(); }} />}
    </>
  );
}

function PasswordCell({ account, showAll, onReset }: { account: Account; showAll: boolean; onReset: () => void }) {
  const [show, setShow] = useState(false);
  const toast = useToast();
  if (account.password == null) {
    return <button className="btn btn-sm btn-ghost" onClick={onReset} title="This password was set before passwords were stored readable. Reset it to see it here.">Not saved · reset</button>;
  }
  const visible = show || showAll;
  const copy = async () => {
    try { await navigator.clipboard.writeText(account.password!); toast(`Password for ${account.username} copied`); }
    catch { toast('Could not copy – select the text instead', 'error'); }
  };
  return (
    <div className="row gap-s" style={{ flexWrap: 'nowrap' }}>
      <code style={{ minWidth: 90 }}>{visible ? account.password : '••••••••'}</code>
      <button className="btn btn-sm btn-ghost" onClick={() => setShow(v => !v)} aria-label={visible ? 'Hide password' : 'Show password'} title={visible ? 'Hide' : 'Show'}><Icon name="eye" size={14} /></button>
      <button className="btn btn-sm btn-ghost" onClick={copy}>Copy</button>
    </div>
  );
}

function ResetModal({ account, onClose }: { account: Account; onClose: () => void }) {
  const [p, setP] = useState('');
  const [p2, setP2] = useState('');
  const { busy, run } = useAction();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => api.resetPassword(account.refId, p), `Password changed for ${account.username}`) !== undefined) onClose();
  };
  return (
    <Modal title={`Reset password · ${account.name}`} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="reset-form" disabled={busy || p.length < 6 || p !== p2}>Set password</button></>}>
      <form id="reset-form" className="form-grid" onSubmit={submit}>
        <Field label="New password" hint="At least 6 characters"><input type="password" value={p} onChange={e => setP(e.target.value)} autoComplete="new-password" autoFocus /></Field>
        <Field label="Repeat password"><input type="password" value={p2} onChange={e => setP2(e.target.value)} autoComplete="new-password" /></Field>
        {p2 && p !== p2 && <div className="form-error field full">Passwords do not match.</div>}
        <p className="muted field full" style={{ margin: 0 }}>Share the new password with {account.name} privately. It will also be shown on this page. They can change it themselves under “My account”.</p>
      </form>
    </Modal>
  );
}

export function ActivityPage() {
  const act = useApi(() => api.getActivity(200));
  return (
    <>
      <div className="page-head"><div><h2>Activity log</h2><p>The latest 200 actions across the academy.</p></div><button className="btn" onClick={act.reload}>Refresh</button></div>
      <Card pad={false}><Async state={act}>{a => <ActivityList items={a} />}</Async></Card>
    </>
  );
}

export function ProfilePage() {
  const { user, signOut } = useAuth();
  const [f, setF] = useState({ current: '', next: '', repeat: '' });
  const { busy, run } = useAction();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => api.changePassword(f.current, f.next), 'Password changed') !== undefined) setF({ current: '', next: '', repeat: '' });
  };
  return (
    <>
      <div className="page-head"><div><h2>My account</h2><p>Your sign-in details.</p></div></div>
      <div className="grid grid-2">
        <Card title="Profile">
          <div className="profile-head">
            <Avatar name={user!.name} size={72} />
            <div className="grow"><h2 style={{ fontSize: 20 }}>{user!.name}</h2><div className="row gap-s" style={{ marginTop: 6 }}><Badge>{user!.role}</Badge><code>{user!.username}</code><span className="muted">{user!.refId}</span></div></div>
          </div>
          <div className="row gap-s mt">
            {user!.role === 'student' && <Link className="btn" to={`/admin/my/report`}>My report</Link>}
            {user!.role === 'staff' && <Link className="btn" to={`/admin/staff/${user!.refId}`}>My staff profile</Link>}
            <button className="btn btn-ghost" onClick={signOut}><Icon name="logout" />Sign out</button>
          </div>
        </Card>
        <Card title="Change password">
          <form className="form-grid" onSubmit={submit}>
            <Field label="Current password" full><input type="password" value={f.current} onChange={e => setF(x => ({ ...x, current: e.target.value }))} autoComplete="current-password" required /></Field>
            <Field label="New password" hint="At least 6 characters"><input type="password" value={f.next} onChange={e => setF(x => ({ ...x, next: e.target.value }))} autoComplete="new-password" required minLength={6} /></Field>
            <Field label="Repeat new password"><input type="password" value={f.repeat} onChange={e => setF(x => ({ ...x, repeat: e.target.value }))} autoComplete="new-password" required /></Field>
            {f.repeat && f.next !== f.repeat && <div className="form-error field full">Passwords do not match.</div>}
            <div className="field full"><button className="btn btn-primary" disabled={busy || f.next.length < 6 || f.next !== f.repeat}>Update password</button></div>
          </form>
        </Card>
      </div>
    </>
  );
}
