import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import * as api from '../lib/api';
import { useAuth } from '../lib/auth';
import { BarChart, HBars, LineChart, Ring } from '../lib/charts';
import { useBatchNames } from '../lib/batches';
import { downloadCsv, fmtDate, signed, todayISO } from '../lib/format';
import { useApi } from '../lib/useApi';
import { Async, Avatar, Badge, Card, Empty, Field, Icon, ImageInput, Modal, Progress, SearchBox, Stat, Tabs, useAction, useConfirm } from '../lib/ui';
import type { AssessmentInput, SkillKey, Student } from '../lib/types';
import { StudentReportView } from './Reports';
import { fideBody, fideForm, FideInputs, FideRows, hasFide, Ratings } from '../lib/fide';

/* ───────── list ───────── */
export function StudentsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const students = useApi(() => api.getStudents());
  const batchNames = useBatchNames();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [batch, setBatch] = useState(() => params.get('batch') ?? '');
  const [level, setLevel] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState<Student | 'new' | null>(params.get('new') && isAdmin ? 'new' : null);
  const nav = useNavigate();

  const list = useMemo(() => (students.data ?? []).filter(s =>
    (!q || `${s.name} ${s.id} ${s.parent} ${s.phone} ${s.email} ${s.fideId ?? ''}`.toLowerCase().includes(q.toLowerCase())) &&
    (!batch || s.batch === batch) && (!level || s.level === level) && (!status || s.status === status)), [students.data, q, batch, level, status]);

  const exportCsv = () => downloadCsv(`students-${todayISO()}.csv`, [
    ['ID', 'Name', 'Batch', 'Level', 'Status', 'Gender', 'DOB', 'Age', 'Phone', 'Email', 'Parent', 'Parent phone', 'Address', 'Joined', 'Attendance %', 'Performance', 'FIDE ID', 'STD', 'RPD', 'BLZ'],
    ...list.map(s => [s.id, s.name, s.batch, s.level, s.status, s.gender, s.dob, s.age, s.phone, s.email, s.parent, s.parentPhone, s.address, s.joined, s.attendance, s.performance, s.fideId, s.ratingStd, s.ratingRpd, s.ratingBlz]),
  ]);
  const close = () => { setEditing(null); if (params.get('new')) setParams({}, { replace: true }); };

  return (
    <>
      <div className="page-head">
        <div><h2>Students</h2><p>{students.data ? `${students.data.length} students · ${students.data.filter(s => s.status === 'Active').length} active` : ' '}</p></div>
        <div className="toolbar">
          <button className="btn" onClick={exportCsv} disabled={!list.length}><Icon name="download" />Export CSV</button>
          {isAdmin && <button className="btn btn-primary" onClick={() => setEditing('new')}><Icon name="plus" />Add student</button>}
        </div>
      </div>
      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search name, ID, parent, phone, FIDE ID…" />
        <select className="input" value={batch} onChange={e => setBatch(e.target.value)} aria-label="Batch"><option value="">All batches</option>{batchNames.map(b => <option key={b}>{b}</option>)}</select>
        <select className="input" value={level} onChange={e => setLevel(e.target.value)} aria-label="Level"><option value="">All levels</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select>
        <select className="input" value={status} onChange={e => setStatus(e.target.value)} aria-label="Status"><option value="">Any status</option><option>Active</option><option>Inactive</option></select>
      </div>
      <Card pad={false}>
        <Async state={students}>
          {() => !list.length ? <Empty icon="users" title="No students found" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Student</th><th>Batch</th><th>Level</th><th>Parent</th><th>Attendance</th><th>Score</th><th>FIDE rating</th><th>Status</th>{isAdmin && <th />}</tr></thead>
                <tbody>
                  {list.map(s => (
                    <tr key={s.id} className="clickable" onClick={() => nav(`/admin/students/${s.id}`)}>
                      <td><div className="person"><Avatar name={s.name} photo={s.photo} /><div><strong>{s.name}</strong><span>{s.id} · {s.age} yrs</span></div></div></td>
                      <td className="nowrap">{s.batch}</td>
                      <td><Badge>{s.level}</Badge></td>
                      <td><div>{s.parent || '—'}</div><div className="muted">{s.parentPhone}</div></td>
                      <td style={{ minWidth: 120 }}><div className="row gap-s"><div className="grow"><Progress value={s.attendance} /></div><span className="small">{s.attendance}%</span></div></td>
                      <td><strong>{s.performance}</strong></td>
                      <td><Ratings p={s} empty="—" /></td>
                      <td><Badge>{s.status}</Badge></td>
                      {isAdmin && <td className="actions" onClick={e => e.stopPropagation()}><button className="icon-btn" title="Edit" onClick={() => setEditing(s)}><Icon name="edit" /></button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Async>
      </Card>
      {editing && <StudentForm student={editing === 'new' ? undefined : editing} onClose={close} onSaved={s => { close(); students.reload(); if (editing === 'new') nav(`/admin/students/${s.id}`); }} />}
    </>
  );
}

/* ───────── add / edit ───────── */
const dobToInput = (dob?: string) => { const m = dob?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : dob ?? ''; };
const inputToDob = (v: string) => { const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}/${m[2]}/${m[1]}` : v; };

export function StudentForm({ student, prefill, onClose, onSaved }: { student?: Student; prefill?: Partial<Student>; onClose: () => void; onSaved: (s: Student) => void }) {
  const init = student ?? prefill ?? {};
  const [f, setF] = useState({
    name: init.name ?? '', dob: dobToInput(init.dob), gender: init.gender ?? 'Male', level: init.level ?? 'Beginner', batch: init.batch ?? '',
    phone: init.phone ?? '', email: init.email ?? '', parent: init.parent ?? '', parentPhone: init.parentPhone ?? '', address: init.address ?? '',
    joined: init.joined ?? '', status: init.status ?? 'Active', photo: (init.photo ?? null) as string | null,
    username: init.username ?? '', password: '',
  });
  const [fide, setFide] = useState(fideForm(init));
  const batchNames = useBatchNames();
  const batchOptions = f.batch && !batchNames.includes(f.batch) ? [f.batch, ...batchNames] : batchNames;
  useEffect(() => { if (!f.batch && batchNames.length) setF(v => ({ ...v, batch: batchNames[0] })); }, [batchNames, f.batch]);
  const { busy, run } = useAction();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = { ...f, ...fideBody(fide), dob: f.dob ? inputToDob(f.dob) : null, photo: f.photo ? f.photo.replace(/^https?:\/\/[^/]+/, '') : null };
    if (!f.password) delete body.password;
    if (!f.username) delete body.username;
    const r = await run(() => (student ? api.updateStudent(student.id, body) : api.addStudent(body)), student ? 'Student updated' : 'Student added');
    if (r) onSaved(r);
  };

  return (
    <Modal title={student ? `Edit ${student.name}` : 'Add student'} onClose={onClose} wide
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="student-form" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <form id="student-form" className="form-grid" onSubmit={submit}>
        <ImageInput label="Photo" value={f.photo} onChange={photo => setF(v => ({ ...v, photo }))} round />
        <Field label="Full name *"><input value={f.name} onChange={set('name')} required /></Field>
        <Field label="Date of birth"><input type="date" value={f.dob} onChange={set('dob')} max={todayISO()} /></Field>
        <Field label="Gender"><select value={f.gender} onChange={set('gender')}><option>Male</option><option>Female</option><option>Other</option></select></Field>
        <Field label="Level"><select value={f.level} onChange={set('level')}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></Field>
        <Field label="Batch"><select value={f.batch} onChange={set('batch')} required>{!batchOptions.length && <option value="">No batches yet</option>}{batchOptions.map(b => <option key={b}>{b}</option>)}</select></Field>
        <Field label="Status"><select value={f.status} onChange={set('status')}><option>Active</option><option>Inactive</option></select></Field>
        <Field label="Phone"><input value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Email"><input type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Parent / guardian"><input value={f.parent} onChange={set('parent')} /></Field>
        <Field label="Parent phone"><input value={f.parentPhone} onChange={set('parentPhone')} /></Field>
        <Field label="Address" full><input value={f.address} onChange={set('address')} /></Field>
        <Field label="Joined" hint="e.g. Jan 2025 – leave empty for this month"><input value={f.joined} onChange={set('joined')} /></Field>
        <div />
        <FideInputs value={fide} onChange={setFide} />
        <div className="field full" style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginTop: 4 }}><span className="field-label">Login</span></div>
        <Field label={`Login username${student ? '' : ' *'}`} hint="Used to sign in to the app & student portal"><input value={f.username} onChange={set('username')} required={!student} autoComplete="off" /></Field>
        <Field label={student ? 'New password' : 'Password *'} hint={student ? 'Leave empty to keep the current password' : 'At least 6 characters'}>
          <input type="password" value={f.password} onChange={set('password')} required={!student} minLength={6} autoComplete="new-password" />
        </Field>
      </form>
    </Modal>
  );
}

/* ───────── assessment ───────── */
const SKILLS: SkillKey[] = ['tactics', 'openings', 'endgame', 'analysis', 'tournament'];
export function AssessmentForm({ student, onClose, onSaved }: { student: { id: string; name: string }; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Record<string, string>>({ date: todayISO(), score: '', comments: '', ...Object.fromEntries(SKILLS.map(k => [k, ''])) });
  const { busy, run } = useAction();
  const set = (k: string) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }));
  const avg = SKILLS.map(k => Number(f[k])).filter(n => n > 0);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body: AssessmentInput = { date: f.date, score: Number(f.score), comments: f.comments || undefined };
    for (const k of SKILLS) if (f[k] !== '') body[k] = Number(f[k]);
    if (await run(() => api.addAssessment(student.id, body), 'Assessment saved') !== undefined) onSaved();
  };
  return (
    <Modal title={`New assessment · ${student.name}`} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="assess-form" disabled={busy}>{busy ? 'Saving…' : 'Save assessment'}</button></>}>
      <form id="assess-form" className="form-grid" onSubmit={submit}>
        <Field label="Date"><input type="date" value={f.date} onChange={set('date')} max={todayISO()} required /></Field>
        <Field label="Overall score (0–100) *" hint={avg.length ? `Skill average: ${Math.round(avg.reduce((a, b) => a + b, 0) / avg.length)}` : undefined}>
          <input type="number" min={0} max={100} value={f.score} onChange={set('score')} required />
        </Field>
        {SKILLS.map(k => <Field key={k} label={k[0].toUpperCase() + k.slice(1)}><input type="number" min={0} max={100} value={f[k]} onChange={set(k)} /></Field>)}
        <Field label="Coach comments" full><textarea value={f.comments} onChange={set('comments')} maxLength={500} /></Field>
      </form>
    </Modal>
  );
}

/* ───────── detail ───────── */
type Tab = 'overview' | 'attendance' | 'performance' | 'report';
export function StudentDetail() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const student = useApi(() => api.getStudent(id), [id]);
  const [tab, setTab] = useState<Tab>('overview');
  const [edit, setEdit] = useState(false);
  const [assess, setAssess] = useState(false);
  const [perfKey, setPerfKey] = useState(0);
  const confirm = useConfirm();
  const { run } = useAction();
  const nav = useNavigate();

  const remove = async (s: Student) => {
    if (!await confirm({ title: 'Delete student?', message: `${s.name}, their login, attendance and assessments will be permanently deleted. This cannot be undone.`, confirm: 'Delete', danger: true })) return;
    if (await run(() => api.deleteStudent(s.id), 'Student deleted') !== undefined) nav('/admin/students');
  };

  return (
    <Async state={student}>
      {s => (
        <>
          <div className="row gap-s"><Link to="/admin/students" className="btn btn-sm btn-ghost"><Icon name="left" size={16} />Students</Link></div>
          <Card>
            <div className="profile-head">
              <Avatar name={s.name} photo={s.photo} size={84} />
              <div className="grow">
                <h2>{s.name}</h2>
                <div className="row gap-s mt" style={{ marginTop: 6 }}><Badge>{s.status}</Badge><Badge>{s.level}</Badge><Badge tone="brown">{s.batch}</Badge><span className="muted">{s.id} · {s.age} yrs · joined {s.joined}</span></div>
                {hasFide(s) && <div className="row gap-s" style={{ marginTop: 8 }}>{s.fideId && <span className="muted small">FIDE {s.fideId}</span>}<Ratings p={s} /></div>}
              </div>
              <div className="toolbar">
                <button className="btn" onClick={() => setAssess(true)}><Icon name="plus" />Assessment</button>
                {isAdmin && <button className="btn" onClick={() => setEdit(true)}><Icon name="edit" />Edit</button>}
                {isAdmin && <button className="btn btn-ghost" onClick={() => remove(s)} style={{ color: 'var(--danger)' }}><Icon name="trash" />Delete</button>}
              </div>
            </div>
          </Card>
          <div className="grid grid-4">
            <Stat icon="calendar" tone="amber" label="Attendance" value={`${s.attendance}%`} />
            <Stat icon="activity" tone="pink" label="Current score" value={s.performance} />
            <Stat icon="phone" tone="blue" label="Parent" value={<span style={{ fontSize: 17 }}>{s.parent || '—'}</span>} sub={s.parentPhone} />
            <Stat icon="key" tone="gray" label="Login" value={<span style={{ fontSize: 17 }}>{s.username ?? 'none'}</span>} />
          </div>
          <Tabs<Tab> tabs={[{ key: 'overview', label: 'Profile' }, { key: 'attendance', label: 'Attendance' }, { key: 'performance', label: 'Performance' }, { key: 'report', label: 'Monthly report' }]} value={tab} onChange={setTab} />
          {tab === 'overview' && (
            <div className="grid grid-2">
              <Card title="Profile">
                <dl className="kv">
                  <dt>Date of birth</dt><dd>{s.dob || '—'}</dd><dt>Gender</dt><dd>{s.gender}</dd>
                  <dt>Phone</dt><dd>{s.phone || '—'}</dd><dt>Email</dt><dd>{s.email || '—'}</dd>
                  <dt>Parent / guardian</dt><dd>{s.parent || '—'} {s.parentPhone && `· ${s.parentPhone}`}</dd>
                  <dt>Address</dt><dd>{s.address || '—'}</dd><dt>Batch</dt><dd>{s.batch}</dd><dt>Joined</dt><dd>{s.joined}</dd>
                </dl>
              </Card>
              <Card title="FIDE profile"><dl className="kv"><FideRows p={s} /></dl></Card>
            </div>
          )}
          {tab === 'attendance' && <StudentAttendanceView id={s.id} />}
          {tab === 'performance' && <StudentPerformanceView key={perfKey} id={s.id} />}
          {tab === 'report' && <StudentReportView id={s.id} />}
          {edit && <StudentForm student={s} onClose={() => setEdit(false)} onSaved={n => { setEdit(false); student.setData(n); }} />}
          {assess && <AssessmentForm student={s} onClose={() => setAssess(false)} onSaved={() => { setAssess(false); student.reload(); setPerfKey(k => k + 1); setTab('performance'); }} />}
        </>
      )}
    </Async>
  );
}

export function StudentAttendanceView({ id }: { id: string }) {
  const att = useApi(() => api.getStudentAttendance(id), [id]);
  return (
    <Async state={att}>
      {a => (
        <div className="grid grid-3">
          <Card title="Overall"><div className="row gap" style={{ justifyContent: 'center' }}><Ring value={a.percent} size={130} label="attendance" /><div><div><strong>{a.total}</strong> classes</div><div style={{ color: 'var(--ok)' }}><strong>{a.present}</strong> present</div><div style={{ color: 'var(--danger)' }}><strong>{a.absent}</strong> absent</div></div></div></Card>
          <Card title="Monthly attendance %" className="span-2"><BarChart data={a.monthly} /></Card>
          <Card title="Recent classes" className="span-2" pad={false}>
            {!a.recent.length ? <Empty title="No classes recorded" /> : (
              <div className="list">{a.recent.map(r => (
                <div key={r.date} className="list-item"><Icon name="calendar" /><span className="grow">{fmtDate(r.date)}</span><Badge tone={r.present ? 'green' : 'red'}>{r.present ? 'Present' : 'Absent'}</Badge></div>
              ))}</div>
            )}
          </Card>
        </div>
      )}
    </Async>
  );
}

export function StudentPerformanceView({ id }: { id: string }) {
  const perf = useApi(() => api.getStudentPerformance(id), [id]);
  return (
    <Async state={perf}>
      {p => (
        <>
          <div className="grid grid-3">
            <Stat icon="activity" tone="pink" label="Current score" value={p.current} sub={p.previous !== null ? `${signed(p.improvement)} vs previous (${p.previous})` : 'First assessment'} />
            <Card title="Skills" className="span-2"><HBars items={SKILLS.map(k => ({ label: k, value: p.skills[k] }))} /></Card>
          </div>
          <div className="grid grid-3">
            <Card title="Score history" className="span-2"><LineChart data={{ labels: p.history.map(h => fmtDate(h.date).split(' ')[1]), values: p.history.map(h => h.score) }} /></Card>
            <Card title="Coach comments">
              {p.comments.length ? p.comments.map(c => <blockquote key={c.id} style={{ margin: '0 0 12px', paddingLeft: 12, borderLeft: '3px solid var(--mint)' }}><p style={{ margin: 0 }}>{c.text}</p><span className="muted">— {c.coach}, {fmtDate(c.date)}</span></blockquote>) : <Empty title="No comments yet" />}
            </Card>
          </div>
          <Card title="Recent assessments" pad={false}>
            {!p.assessments.length ? <Empty title="No assessments yet" /> : (
              <div className="table-wrap"><table className="table"><thead><tr><th>Date</th><th>Score</th><th>Level</th></tr></thead><tbody>
                {p.assessments.map(a => <tr key={a.id}><td>{fmtDate(a.date)}</td><td><strong>{a.score}</strong></td><td><Badge>{a.level}</Badge></td></tr>)}
              </tbody></table></div>
            )}
          </Card>
        </>
      )}
    </Async>
  );
}
