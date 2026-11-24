import { FormEvent, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import * as api from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtDate, fmtTime, todayISO } from '../lib/format';
import { useApi } from '../lib/useApi';
import { Async, Avatar, Badge, Card, Empty, Field, Icon, Modal, SearchBox, Stat, Tabs, useAction, useConfirm } from '../lib/ui';
import type { Match, MatchResult, MatchStatus, Staff, Student } from '../lib/types';

const TYPES = ['School Tournament', 'Academy Tournament', 'Inter-School Tournament', 'District Tournament', 'State Tournament', 'Rated Tournament', 'Friendly Match', 'Online Tournament'];

export function MatchesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const matches = useApi(api.getMatches);
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<'all' | MatchStatus>('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Match | 'new' | null>(params.get('new') && isAdmin ? 'new' : null);
  const nav = useNavigate();
  const all = matches.data ?? [];
  const list = useMemo(() => all
    .filter(m => (tab === 'all' || m.status === tab) && (!q || `${m.name} ${m.type} ${m.venue}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (a.status === 'Completed' ? 1 : 0) - (b.status === 'Completed' ? 1 : 0) || (a.status === 'Completed' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date))), [all, tab, q]);
  const close = () => { setEditing(null); if (params.get('new')) setParams({}, { replace: true }); };

  return (
    <>
      <div className="page-head">
        <div><h2>Matches & tournaments</h2><p>{user?.role === 'student' ? 'Events you are playing in.' : 'Schedule events, assign players and coaches, record results.'}</p></div>
        {isAdmin && <button className="btn btn-primary" onClick={() => setEditing('new')}><Icon name="plus" />Schedule match</button>}
      </div>
      <div className="grid grid-3">
        <Stat icon="calendar" tone="blue" label="Upcoming" value={all.filter(m => m.status === 'Upcoming').length} />
        <Stat icon="clock" tone="amber" label="Today" value={all.filter(m => m.status === 'Ongoing').length} />
        <Stat icon="trophy" label="Completed" value={all.filter(m => m.status === 'Completed').length} />
      </div>
      <div className="toolbar">
        <Tabs tabs={[{ key: 'all', label: 'All' }, { key: 'Upcoming', label: 'Upcoming' }, { key: 'Ongoing', label: 'Today' }, { key: 'Completed', label: 'Completed' }]} value={tab} onChange={setTab} />
        <SearchBox value={q} onChange={setQ} placeholder="Search matches…" />
      </div>
      <Card pad={false}>
        <Async state={matches}>
          {() => !list.length ? <Empty icon="trophy" title="No matches" /> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Match</th><th>Date & time</th><th>Venue</th><th>Players</th><th>Status</th>{isAdmin && <th />}</tr></thead>
              <tbody>{list.map(m => (
                <tr key={m.id} className="clickable" onClick={() => nav(`/admin/matches/${m.id}`)}>
                  <td><strong>{m.name}</strong><div className="muted">{m.type}</div></td>
                  <td className="nowrap">{fmtDate(m.date)}<div className="muted">{fmtTime(m.startTime)}{m.endTime && ` – ${fmtTime(m.endTime)}`}</div></td>
                  <td>{m.venue || '—'}</td>
                  <td>{m.studentIds.length}</td>
                  <td><Badge>{m.status}</Badge></td>
                  {isAdmin && <td className="actions" onClick={e => e.stopPropagation()}><button className="icon-btn" title="Edit" onClick={() => setEditing(m)}><Icon name="edit" /></button></td>}
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Async>
      </Card>
      {editing && <MatchForm match={editing === 'new' ? undefined : editing} onClose={close} onSaved={m => { close(); matches.reload(); if (editing === 'new') nav(`/admin/matches/${m.id}`); }} />}
    </>
  );
}

function PeoplePicker<T extends { id: string; name: string; photo?: string }>({ label, people, value, onChange, extra }: { label: string; people: T[]; value: string[]; onChange: (v: string[]) => void; extra?: (p: T) => string }) {
  const [q, setQ] = useState('');
  const shown = people.filter(p => !q || p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="field full">
      <div className="row between"><span className="field-label">{label} ({value.length} selected)</span><input className="input" style={{ width: 180, height: 32 }} placeholder="Filter…" value={q} onChange={e => setQ(e.target.value)} /></div>
      <div className="chip-select" style={{ maxHeight: 150, overflowY: 'auto' }}>
        {shown.map(p => {
          const on = value.includes(p.id);
          return <button type="button" key={p.id} className={`chip ${on ? 'on' : ''}`} onClick={() => onChange(on ? value.filter(x => x !== p.id) : [...value, p.id])}>
            {on && <Icon name="check" size={14} />}{p.name}{extra && <span className="muted">· {extra(p)}</span>}
          </button>;
        })}
      </div>
    </div>
  );
}

function MatchForm({ match, onClose, onSaved }: { match?: Match; onClose: () => void; onSaved: (m: Match) => void }) {
  const students = useApi(() => api.getStudents());
  const staff = useApi(api.getStaff);
  const [f, setF] = useState({ name: match?.name ?? '', type: match?.type ?? TYPES[0], venue: match?.venue ?? '', date: match?.date ?? todayISO(), startTime: match?.startTime ?? '09:00', endTime: match?.endTime ?? '' });
  const [studentIds, setStudentIds] = useState(match?.studentIds ?? []);
  const [staffIds, setStaffIds] = useState(match?.staffIds ?? []);
  const { busy, run } = useAction();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = { ...f, studentIds, staffIds };
    const r = await run(() => (match ? api.updateMatch(match.id, body) : api.createMatch(body)), match ? 'Match updated' : 'Match scheduled');
    if (r) onSaved(r);
  };
  return (
    <Modal title={match ? 'Edit match' : 'Schedule a match'} onClose={onClose} wide
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="match-form" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <form id="match-form" className="form-grid" onSubmit={submit}>
        <Field label="Match name *" full><input value={f.name} onChange={set('name')} required /></Field>
        <Field label="Type"><input list="match-types" value={f.type} onChange={set('type')} required /><datalist id="match-types">{TYPES.map(t => <option key={t} value={t} />)}</datalist></Field>
        <Field label="Venue"><input value={f.venue} onChange={set('venue')} /></Field>
        <Field label="Date *"><input type="date" value={f.date} onChange={set('date')} required /></Field>
        <div className="form-grid" style={{ gap: 10 }}>
          <Field label="Start"><input type="time" value={f.startTime} onChange={set('startTime')} /></Field>
          <Field label="End"><input type="time" value={f.endTime} onChange={set('endTime')} /></Field>
        </div>
        <PeoplePicker<Student> label="Students" people={(students.data ?? []).filter(s => s.status === 'Active' || studentIds.includes(s.id))} value={studentIds} onChange={setStudentIds} extra={s => s.batch} />
        <PeoplePicker<Staff> label="Coaches" people={staff.data ?? []} value={staffIds} onChange={setStaffIds} />
      </form>
    </Modal>
  );
}

const EMPTY_RESULT: MatchResult = { played: 0, wins: 0, draws: 0, losses: 0, points: '', rank: '' };

function ResultForm({ match, student, onClose, onSaved }: { match: Match; student: { id: string; name: string }; onClose: () => void; onSaved: (m: Match) => void }) {
  const [r, setR] = useState<MatchResult>(match.results?.[student.id] ?? EMPTY_RESULT);
  const { busy, run } = useAction();
  const num = (k: 'played' | 'wins' | 'draws' | 'losses') => (e: { target: { value: string } }) => setR(v => ({ ...v, [k]: Math.max(0, Number(e.target.value) || 0) }));
  const auto = `${r.wins + r.draws / 2}/${r.played}`;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const m = await run(() => api.saveResult(match.id, student.id, { ...r, points: r.points || auto }), 'Result saved');
    if (m) onSaved(m);
  };
  return (
    <Modal title={`Result · ${student.name}`} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="result-form" disabled={busy}>{busy ? 'Saving…' : 'Save result'}</button></>}>
      <form id="result-form" className="form-grid" onSubmit={submit}>
        <Field label="Games played"><input type="number" min={0} max={100} value={r.played} onChange={num('played')} /></Field>
        <Field label="Wins"><input type="number" min={0} max={100} value={r.wins} onChange={num('wins')} /></Field>
        <Field label="Draws"><input type="number" min={0} max={100} value={r.draws} onChange={num('draws')} /></Field>
        <Field label="Losses"><input type="number" min={0} max={100} value={r.losses} onChange={num('losses')} /></Field>
        <Field label="Points" hint={`Leave empty for ${auto}`}><input value={r.points} onChange={e => setR(v => ({ ...v, points: e.target.value }))} placeholder={auto} maxLength={10} /></Field>
        <Field label="Rank" hint="e.g. 1st, 2nd, 3rd – top 3 appear on the website"><input value={r.rank} onChange={e => setR(v => ({ ...v, rank: e.target.value }))} maxLength={10} /></Field>
        {r.wins + r.draws + r.losses > r.played && <div className="form-error field full">Wins + draws + losses is more than games played.</div>}
      </form>
    </Modal>
  );
}

export function MatchDetail() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const match = useApi(() => api.getMatch(id), [id]);
  const students = useApi(async () => (user?.role === 'student' ? [] : api.getStudents()));
  const staff = useApi(api.getStaff);
  const [edit, setEdit] = useState(false);
  const [result, setResult] = useState<{ id: string; name: string } | null>(null);
  const confirm = useConfirm();
  const { run } = useAction();
  const nav = useNavigate();

  return (
    <Async state={match}>
      {m => {
        const canResult = isAdmin || (user?.role === 'staff' && m.staffIds.includes(user.refId));
        const byId = new Map((students.data ?? []).map(s => [s.id, s]));
        const players = m.studentIds.map(sid => byId.get(sid) ?? { id: sid, name: sid === user?.refId ? user.name : sid, photo: undefined } as Pick<Student, 'id' | 'name' | 'photo'>);
        const coaches = (staff.data ?? []).filter(s => m.staffIds.includes(s.id));
        const cancel = async () => {
          if (!await confirm({ title: 'Cancel this match?', message: `"${m.name}" and any recorded results will be deleted.`, confirm: 'Cancel match', danger: true })) return;
          if (await run(() => api.cancelMatch(m.id), 'Match cancelled') !== undefined) nav('/admin/matches');
        };
        return (
          <>
            <div><Link to="/admin/matches" className="btn btn-sm btn-ghost"><Icon name="left" size={16} />Matches</Link></div>
            <Card>
              <div className="profile-head">
                <span className="stat-icon tone-amber" style={{ width: 64, height: 64 }}><Icon name="trophy" size={30} /></span>
                <div className="grow">
                  <h2>{m.name}</h2>
                  <div className="row gap-s" style={{ marginTop: 6 }}><Badge>{m.status}</Badge><Badge tone="brown">{m.type}</Badge></div>
                  <div className="row gap muted" style={{ marginTop: 8 }}>
                    <span className="row gap-s"><Icon name="calendar" size={14} />{fmtDate(m.date)}</span>
                    <span className="row gap-s"><Icon name="clock" size={14} />{fmtTime(m.startTime)}{m.endTime && ` – ${fmtTime(m.endTime)}`}</span>
                    {m.venue && <span className="row gap-s"><Icon name="pin" size={14} />{m.venue}</span>}
                  </div>
                </div>
                {isAdmin && <div className="toolbar">
                  <button className="btn" onClick={() => setEdit(true)}><Icon name="edit" />Edit</button>
                  <button className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={cancel}><Icon name="trash" />Cancel match</button>
                </div>}
              </div>
            </Card>
            <div className="grid grid-3">
              <Card title={`Players & results (${players.length})`} className="span-2" pad={false}>
                {!players.length ? <Empty icon="users" title="No players assigned" /> : (
                  <div className="table-wrap"><table className="table">
                    <thead><tr><th>Player</th><th>Played</th><th>W / D / L</th><th>Points</th><th>Rank</th>{canResult && <th />}</tr></thead>
                    <tbody>{players.map(p => {
                      const r = m.results?.[p.id];
                      return (
                        <tr key={p.id}>
                          <td><div className="person"><Avatar name={p.name} photo={p.photo} size={32} /><strong>{p.name}</strong></div></td>
                          <td>{r?.played ?? '—'}</td><td>{r ? `${r.wins} / ${r.draws} / ${r.losses}` : '—'}</td>
                          <td><strong>{r?.points || '—'}</strong></td><td>{r?.rank ? <Badge tone={/^[123]/.test(r.rank) ? 'amber' : 'gray'}>{r.rank}</Badge> : '—'}</td>
                          {canResult && <td className="actions"><button className="btn btn-sm" onClick={() => setResult(p)}>{r ? 'Edit' : 'Add'} result</button></td>}
                        </tr>
                      );
                    })}</tbody>
                  </table></div>
                )}
              </Card>
              <Card title="Coaches" pad={false}>
                {!coaches.length ? <Empty icon="user" title="No coaches assigned" /> : <div className="list">{coaches.map(c => (
                  <div key={c.id} className="list-item"><Avatar name={c.name} photo={c.photo} /><div className="grow"><strong>{c.name}</strong><div className="muted">{c.batch}</div></div></div>
                ))}</div>}
              </Card>
            </div>
            {edit && <MatchForm match={m} onClose={() => setEdit(false)} onSaved={n => { setEdit(false); match.setData(n); }} />}
            {result && <ResultForm match={m} student={result} onClose={() => setResult(null)} onSaved={n => { setResult(null); match.setData(n); }} />}
          </>
        );
      }}
    </Async>
  );
}
