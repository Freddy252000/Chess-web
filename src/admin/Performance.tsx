import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../lib/api';
import { useAuth } from '../lib/auth';
import { HBars, LineChart } from '../lib/charts';
import { batchesOf, useBatchNames } from '../lib/batches';
import { useApi } from '../lib/useApi';
import { Async, Avatar, Badge, Card, Empty, Icon, Progress, SearchBox, Stat } from '../lib/ui';
import type { Student } from '../lib/types';
import { AssessmentForm } from './Students';

export default function PerformancePage() {
  const { user } = useAuth();
  const students = useApi(() => api.getStudents());
  const summary = useApi(() => api.getReportSummary());
  const me = useApi(async () => (user?.role === 'staff' ? api.getStaffMember(user.refId) : null), [user?.refId]);
  const [batch, setBatch] = useState('');
  const [q, setQ] = useState('');
  const [assess, setAssess] = useState<Student | null>(null);
  const all = useBatchNames();
  const mine = user?.role === 'staff' ? batchesOf(me.data?.batch) : null;

  const list = useMemo(() => (students.data ?? [])
    .filter(s => s.status === 'Active' && (!mine || mine.includes(s.batch)) && (!batch || s.batch === batch) && (!q || s.name.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => b.performance - a.performance), [students.data, batch, q, mine]);
  const avg = list.length ? Math.round(list.reduce((n, s) => n + s.performance, 0) / list.length) : 0;
  const levels = ['Advanced', 'Intermediate', 'Beginner'].map(l => ({ label: l, value: list.filter(s => s.level === l).length }));

  return (
    <>
      <div className="page-head"><div><h2>Performance</h2><p>Assessment scores of active students{mine ? ' in your batches' : ''}.</p></div></div>
      <div className="grid grid-4">
        <Stat icon="activity" tone="pink" label="Average score" value={avg} sub={`${list.length} students`} />
        <Stat icon="star" tone="amber" label="Top performer" value={<span style={{ fontSize: 17 }}>{list[0]?.name ?? '—'}</span>} sub={list[0] ? `${list[0].performance} points` : ''} />
        <Stat icon="target" tone="red" label="Need attention" value={list.filter(s => s.performance > 0 && s.performance < 60).length} sub="score below 60" />
        <Stat icon="file" tone="blue" label="Assessments this month" value={summary.data?.monthly.assessments ?? '—'} />
      </div>
      <div className="grid grid-3">
        <Card title="Academy trend" className="span-2"><Async state={summary}>{s => <LineChart data={s.performance.trend} />}</Async></Card>
        <Card title="Levels"><HBars items={levels} max={1} /></Card>
      </div>
      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search student…" />
        <select className="input" value={batch} onChange={e => setBatch(e.target.value)}><option value="">All batches</option>{(mine ?? all).map(b => <option key={b}>{b}</option>)}</select>
      </div>
      <Card pad={false}>
        <Async state={students}>
          {() => !list.length ? <Empty icon="activity" title="No students" /> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>#</th><th>Student</th><th>Batch</th><th>Level</th><th style={{ width: 240 }}>Score</th><th /></tr></thead>
              <tbody>{list.map((s, i) => (
                <tr key={s.id}>
                  <td className="muted">{i + 1}</td>
                  <td><Link to={`/admin/students/${s.id}`} className="person" style={{ color: 'inherit', textDecoration: 'none' }}><Avatar name={s.name} photo={s.photo} /><div><strong>{s.name}</strong><span>{s.id}</span></div></Link></td>
                  <td>{s.batch}</td><td><Badge>{s.level}</Badge></td>
                  <td><div className="row gap-s"><div className="grow"><Progress value={s.performance} /></div><strong>{s.performance || '—'}</strong></div></td>
                  <td className="actions"><button className="btn btn-sm" onClick={() => setAssess(s)}><Icon name="plus" size={14} />Assess</button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Async>
      </Card>
      {assess && <AssessmentForm student={assess} onClose={() => setAssess(null)} onSaved={() => { setAssess(null); students.reload(); summary.reload(); }} />}
    </>
  );
}
