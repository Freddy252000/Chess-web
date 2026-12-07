import { FormEvent, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import * as api from '../lib/api';
import { useAuth } from '../lib/auth';
import { downloadCsv, fmtDate, todayISO } from '../lib/format';
import { batchesOf, formatBatches, useBatchNames } from '../lib/batches';
import { useApi } from '../lib/useApi';
import { Async, Avatar, Badge, Card, Empty, Field, Icon, ImageInput, Modal, SearchBox, Stat, useAction, useConfirm } from '../lib/ui';
import type { Staff } from '../lib/types';
import { fideBody, fideForm, FideInputs, FideRows, hasFide, Ratings } from '../lib/fide';

export function StaffPage() {
  const staff = useApi(api.getStaff);
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Staff | 'new' | null>(params.get('new') ? 'new' : null);
  const nav = useNavigate();
  const list = useMemo(() => (staff.data ?? []).filter(s => !q || `${s.name} ${s.id} ${s.email} ${s.phone} ${s.batch} ${s.fideId ?? ''}`.toLowerCase().includes(q.toLowerCase())), [staff.data, q]);
  const close = () => { setEditing(null); if (params.get('new')) setParams({}, { replace: true }); };

  return (
    <>
      <div className="page-head">
        <div><h2>Staff & coaches</h2><p>{staff.data ? `${staff.data.length} members` : ' '}</p></div>
        <div className="toolbar">
          <button className="btn" disabled={!list.length} onClick={() => downloadCsv(`staff-${todayISO()}.csv`, [
            ['ID', 'Name', 'Email', 'Phone', 'Batches', 'Status', 'Joined', 'Address', 'Students', 'FIDE ID', 'STD', 'RPD', 'BLZ'],
            ...list.map(s => [s.id, s.name, s.email, s.phone, s.batch, s.status, s.joined, s.address, s.students, s.fideId, s.ratingStd, s.ratingRpd, s.ratingBlz])])}><Icon name="download" />Export CSV</button>
          <button className="btn btn-primary" onClick={() => setEditing('new')}><Icon name="plus" />Add staff</button>
        </div>
      </div>
      <div className="toolbar"><SearchBox value={q} onChange={setQ} placeholder="Search staff…" /></div>
      <Card pad={false}>
        <Async state={staff}>
          {() => !list.length ? <Empty icon="user" title="No staff found" /> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Name</th><th>Contact</th><th>Batches</th><th>Students</th><th>FIDE rating</th><th>Status</th><th /></tr></thead>
              <tbody>{list.map(s => (
                <tr key={s.id} className="clickable" onClick={() => nav(`/admin/staff/${s.id}`)}>
                  <td><div className="person"><Avatar name={s.name} photo={s.photo} /><div><strong>{s.name}</strong><span>{s.id} · since {s.joined}</span></div></div></td>
                  <td><div>{s.email || '—'}</div><div className="muted">{s.phone}</div></td>
                  <td>{s.batch}</td><td>{s.students}</td><td><Ratings p={s} empty="—" /></td><td><Badge>{s.status}</Badge></td>
                  <td className="actions" onClick={e => e.stopPropagation()}><button className="icon-btn" title="Edit" onClick={() => setEditing(s)}><Icon name="edit" /></button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Async>
      </Card>
      {editing && <StaffForm member={editing === 'new' ? undefined : editing} onClose={close} onSaved={() => { close(); staff.reload(); }} />}
    </>
  );
}

function StaffForm({ member, onClose, onSaved }: { member?: Staff; onClose: () => void; onSaved: (s: Staff) => void }) {
  const [f, setF] = useState({
    name: member?.name ?? '', email: member?.email ?? '', phone: member?.phone ?? '', status: member?.status ?? 'Active',
    joined: member?.joined ?? '', address: member?.address ?? '', photo: (member?.photo ?? null) as string | null,
    username: member?.username ?? '', password: '',
  });
  const [batches, setBatches] = useState<string[]>(batchesOf(member?.batch));
  const batchNames = useBatchNames();
  const batchOptions = [...batchNames, ...batches.filter(b => !batchNames.includes(b))];
  const [fide, setFide] = useState(fideForm(member));
  const { busy, run } = useAction();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }));
  const toggle = (b: string) => setBatches(v => (v.includes(b) ? v.filter(x => x !== b) : batchOptions.filter(x => x === b || v.includes(x))));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!batches.length) return;
    const body: Record<string, unknown> = { ...f, ...fideBody(fide), batch: formatBatches(batches), photo: f.photo ? f.photo.replace(/^https?:\/\/[^/]+/, '') : null };
    if (!f.password) delete body.password;
    if (!f.username) delete body.username;
    const r = await run(() => (member ? api.updateStaff(member.id, body) : api.addStaff(body)), member ? 'Staff updated' : 'Staff added');
    if (r) onSaved(r);
  };
  return (
    <Modal title={member ? `Edit ${member.name}` : 'Add staff member'} onClose={onClose} wide
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="staff-form" disabled={busy || !batches.length}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <form id="staff-form" className="form-grid" onSubmit={submit}>
        <ImageInput label="Photo" value={f.photo} onChange={photo => setF(v => ({ ...v, photo }))} round />
        <Field label="Full name *"><input value={f.name} onChange={set('name')} required /></Field>
        <Field label="Status"><select value={f.status} onChange={set('status')}><option>Active</option><option>Inactive</option></select></Field>
        <Field label="Email"><input type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Phone"><input value={f.phone} onChange={set('phone')} /></Field>
        <div className="field full">
          <span className="field-label">Batches taught *</span>
          <div className="chip-select">{!batchOptions.length && <span className="muted">No batches yet – add them under Batches.</span>}{batchOptions.map(b => <button type="button" key={b} className={`chip ${batches.includes(b) ? 'on' : ''}`} onClick={() => toggle(b)}>{batches.includes(b) && <Icon name="check" size={14} />}{b}</button>)}</div>
        </div>
        <Field label="Address" full><input value={f.address} onChange={set('address')} /></Field>
        <Field label="Joined" hint="e.g. Jun 2023 – leave empty for this month"><input value={f.joined} onChange={set('joined')} /></Field>
        <div />
        <FideInputs value={fide} onChange={setFide} />
        <div className="field full" style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginTop: 4 }}><span className="field-label">Login</span></div>
        <Field label={`Login username${member ? '' : ' *'}`}><input value={f.username} onChange={set('username')} required={!member} autoComplete="off" /></Field>
        <Field label={member ? 'New password' : 'Password *'} hint={member ? 'Leave empty to keep the current password' : 'At least 6 characters'}>
          <input type="password" value={f.password} onChange={set('password')} required={!member} minLength={6} autoComplete="new-password" />
        </Field>
      </form>
    </Modal>
  );
}

export function StaffDetail() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const member = useApi(() => api.getStaffMember(id), [id]);
  const matches = useApi(api.getMatches);
  const [edit, setEdit] = useState(false);
  const confirm = useConfirm();
  const { run } = useAction();
  const nav = useNavigate();

  const remove = async (s: Staff) => {
    if (!await confirm({ title: 'Delete staff member?', message: `${s.name} and their login will be permanently deleted.`, confirm: 'Delete', danger: true })) return;
    if (await run(() => api.deleteStaff(s.id), 'Staff member deleted') !== undefined) nav('/admin/staff');
  };

  return (
    <Async state={member}>
      {s => {
        const mine = (matches.data ?? []).filter(m => m.staffIds.includes(s.id));
        return (
          <>
            {isAdmin && <div><Link to="/admin/staff" className="btn btn-sm btn-ghost"><Icon name="left" size={16} />Staff</Link></div>}
            <Card>
              <div className="profile-head">
                <Avatar name={s.name} photo={s.photo} size={84} />
                <div className="grow"><h2>{s.name}</h2><div className="row gap-s" style={{ marginTop: 6 }}><Badge>{s.status}</Badge><Badge tone="brown">{s.batch}</Badge><span className="muted">{s.id} · since {s.joined}</span></div>{hasFide(s) && <div className="row gap-s" style={{ marginTop: 8 }}>{s.fideId && <span className="muted small">FIDE {s.fideId}</span>}<Ratings p={s} /></div>}</div>
                {isAdmin && <div className="toolbar">
                  <button className="btn" onClick={() => setEdit(true)}><Icon name="edit" />Edit</button>
                  <button className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => remove(s)}><Icon name="trash" />Delete</button>
                </div>}
              </div>
            </Card>
            <div className="grid grid-3">
              <Stat icon="users" label="Students" value={s.students} sub={s.batch} />
              <Stat icon="trophy" tone="amber" label="Matches assigned" value={mine.length} />
              <Stat icon="key" tone="gray" label="Login" value={<span style={{ fontSize: 17 }}>{s.username ?? 'none'}</span>} />
            </div>
            <div className="grid grid-2">
              <Card title="Details"><dl className="kv"><dt>Email</dt><dd>{s.email || '—'}</dd><dt>Phone</dt><dd>{s.phone || '—'}</dd><dt>Address</dt><dd>{s.address || '—'}</dd><dt>Joined</dt><dd>{s.joined}</dd><FideRows p={s} /></dl></Card>
              <Card title="Assigned matches" pad={false}>
                {!mine.length ? <Empty icon="trophy" title="No matches assigned" /> : <div className="list">{mine.map(m => (
                  <Link key={m.id} to={`/admin/matches/${m.id}`} className="list-item" style={{ color: 'inherit', textDecoration: 'none' }}><div className="grow"><strong>{m.name}</strong><div className="muted">{fmtDate(m.date)} · {m.venue}</div></div><Badge>{m.status}</Badge></Link>
                ))}</div>}
              </Card>
            </div>
            {edit && <StaffForm member={s} onClose={() => setEdit(false)} onSaved={n => { setEdit(false); member.setData(n); }} />}
          </>
        );
      }}
    </Async>
  );
}
