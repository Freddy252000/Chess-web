import { Link } from 'react-router-dom';
import * as api from '../lib/api';
import { useAuth } from '../lib/auth';
import { HBars, LineChart, Ring } from '../lib/charts';
import { fmtDate, fmtTime, signed, timeAgo } from '../lib/format';
import { useApi } from '../lib/useApi';
import { Async, Avatar, Badge, Card, Empty, Icon, Progress, Stat } from '../lib/ui';
import type { Activity, Match } from '../lib/types';

const DOT = { success: 'var(--ok)', primary: 'var(--green)', default: '#CBD5E1' };
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

function Hello({ sub }: { sub: string }) {
  const { user } = useAuth();
  return <div className="page-head"><div><h2>{greeting()}, {user?.name.split(' ')[0]}</h2><p>{sub}</p></div></div>;
}

export function ActivityList({ items }: { items: Activity[] }) {
  if (!items.length) return <Empty title="Nothing yet" />;
  return (
    <div className="list">
      {items.map(a => (
        <div key={a.id} className="list-item">
          <span className="dot" style={{ background: DOT[a.type] }} />
          <div className="grow"><div>{a.text}</div><div className="muted">{timeAgo(a.time)}</div></div>
        </div>
      ))}
    </div>
  );
}

export function UpcomingMatches({ matches, limit = 4 }: { matches: Match[]; limit?: number }) {
  const up = matches.filter(m => m.status !== 'Completed').slice(0, limit);
  if (!up.length) return <Empty icon="trophy" title="No upcoming matches" />;
  return (
    <div className="list">
      {up.map(m => (
        <Link key={m.id} to={`/admin/matches/${m.id}`} className="list-item" style={{ color: 'inherit', textDecoration: 'none' }}>
          <span className="stat-icon tone-amber"><Icon name="trophy" /></span>
          <div className="grow"><strong>{m.name}</strong><div className="muted">{fmtDate(m.date)} · {fmtTime(m.startTime)} · {m.venue}</div></div>
          <Badge>{m.status}</Badge>
        </Link>
      ))}
    </div>
  );
}

export function AdminDashboard() {
  const dash = useApi(api.getAdminDashboard);
  const matches = useApi(api.getMatches);
  return (
    <>
      <Hello sub="Here is what is happening at your academy today." />
      <Async state={dash}>
        {d => (
          <>
            <div className="grid grid-4">
              <Stat icon="users" label="Students" value={d.students.total} sub={`${d.students.active} active`} />
              <Stat icon="user" tone="blue" label="Staff" value={d.staff.total} sub={`${d.staff.active} active`} />
              <Stat icon="calendar" tone="amber" label="Latest attendance" value={d.attendance ? `${d.attendance.percent}%` : '—'}
                sub={d.attendance ? `${d.attendance.present}/${d.attendance.total} · ${fmtDate(d.attendance.date)}` : 'No records yet'} />
              <Stat icon="activity" tone="pink" label="Avg performance" value={`${d.performance.avg}%`} sub={`${signed(d.performance.delta)}% vs last month`} />
            </div>
            <div className="grid grid-3">
              <Card title="Performance trend" actions={<Badge tone="green">Last 12 months</Badge>} className="span-2"><LineChart data={d.trend} /></Card>
              <Card title="Quick actions">
                <div className="grid grid-2" style={{ gap: 10 }}>
                  <Link className="btn" to="/admin/students?new=1"><Icon name="plus" />Student</Link>
                  <Link className="btn" to="/admin/staff?new=1"><Icon name="plus" />Staff</Link>
                  <Link className="btn" to="/admin/attendance"><Icon name="calendar" />Attendance</Link>
                  <Link className="btn" to="/admin/matches?new=1"><Icon name="trophy" />Match</Link>
                  <Link className="btn" to="/admin/reports"><Icon name="chart" />Reports</Link>
                  <Link className="btn" to="/admin/website/posts"><Icon name="file" />News post</Link>
                </div>
                <Link to="/admin/enquiries" className="list-item" style={{ marginTop: 14, padding: '12px 0 0', color: 'inherit', textDecoration: 'none' }}>
                  <span className="stat-icon tone-blue"><Icon name="inbox" /></span>
                  <div className="grow"><strong>{d.enquiries.new} new enquiries</strong><div className="muted">from the website</div></div>
                  <Icon name="right" />
                </Link>
              </Card>
            </div>
            <div className="grid grid-3">
              <Card title="Recent activity" actions={<Link to="/admin/activity" className="small">View all</Link>} pad={false}><ActivityList items={d.activity} /></Card>
              <Card title="Upcoming matches" actions={<Link to="/admin/matches" className="small">All matches</Link>} pad={false}>
                <Async state={matches}>{m => <UpcomingMatches matches={m} />}</Async>
              </Card>
              <Card title="Students by batch & level">
                <HBars items={d.batches.map(b => ({ label: b.batch, value: b.n }))} max={1} />
                <div style={{ height: 18 }} />
                <HBars items={d.levels.map(l => ({ label: l.level, value: l.n }))} max={1} />
              </Card>
            </div>
          </>
        )}
      </Async>
    </>
  );
}

export function StaffDashboard() {
  const dash = useApi(api.getStaffDashboard);
  const matches = useApi(api.getMatches);
  return (
    <>
      <Hello sub="Your batches at a glance." />
      <Async state={dash}>
        {d => (
          <>
            <div className="grid grid-4">
              <Stat icon="users" label="My students" value={d.myStudents} sub={d.batch} />
              <Stat icon="calendar" tone="amber" label="Latest attendance" value={d.attendance ? `${d.attendance.percent}%` : '—'} sub={d.attendance ? fmtDate(d.attendance.date) : 'Not marked yet'} />
              <Stat icon="chart" tone="blue" label="This month" value={`${d.monthRate}%`} sub="attendance rate" />
              <Stat icon="activity" tone="pink" label="Avg performance" value={`${d.performance.avg}%`} sub={`${signed(d.performance.delta)}% vs last month`} />
            </div>
            <div className="grid grid-3">
              <Card title="My students" className="span-2" pad={false} actions={<Link to="/admin/attendance" className="btn btn-sm btn-primary">Mark attendance</Link>}>
                {!d.students.length ? <Empty title="No students in your batches" /> : (
                  <div className="table-wrap"><table className="table"><tbody>
                    {d.students.map(s => (
                      <tr key={s.id}>
                        <td><Link to={`/admin/students/${s.id}`} className="person" style={{ color: 'inherit', textDecoration: 'none' }}><Avatar name={s.name} photo={s.photo} /><div><strong>{s.name}</strong><span>{s.id}</span></div></Link></td>
                        <td><Badge>{s.level}</Badge></td>
                        <td style={{ width: 200 }}><div className="row gap-s"><div className="grow"><Progress value={s.performance} /></div><strong>{s.performance}</strong></div></td>
                      </tr>
                    ))}
                  </tbody></table></div>
                )}
              </Card>
              <Card title="Upcoming matches" pad={false}><Async state={matches}>{m => <UpcomingMatches matches={m} />}</Async></Card>
            </div>
          </>
        )}
      </Async>
    </>
  );
}

export function StudentDashboard() {
  const { user } = useAuth();
  const id = user!.refId;
  const me = useApi(() => api.getStudent(id), [id]);
  const att = useApi(() => api.getStudentAttendance(id), [id]);
  const perf = useApi(() => api.getStudentPerformance(id), [id]);
  const matches = useApi(api.getMatches);
  return (
    <>
      <Hello sub="Keep practising – every game makes you stronger." />
      <Async state={me}>
        {s => (
          <div className="grid grid-4">
            <Stat icon="target" label="Level" value={<span style={{ fontSize: 20 }}>{s.level}</span>} sub={s.batch} />
            <Stat icon="calendar" tone="amber" label="Attendance" value={`${s.attendance}%`} sub={att.data ? `${att.data.present} of ${att.data.total} classes` : ''} />
            <Stat icon="activity" tone="pink" label="Current score" value={s.performance} sub={perf.data ? `${signed(perf.data.improvement)} since last assessment` : ''} />
            <Stat icon="trophy" tone="brown" label="Matches" value={matches.data?.length ?? '—'} sub={`${matches.data?.filter(m => m.status !== 'Completed').length ?? 0} upcoming`} />
          </div>
        )}
      </Async>
      <div className="grid grid-3">
        <Card title="Score history" className="span-2"><Async state={perf}>{p => <LineChart data={{ labels: p.history.map(h => fmtDate(h.date).split(' ')[1]), values: p.history.map(h => h.score) }} />}</Async></Card>
        <Card title="Attendance">
          <Async state={att}>{a => <div className="row gap" style={{ justifyContent: 'center' }}><Ring value={a.percent} label="overall" /><div><div><strong>{a.present}</strong> present</div><div><strong>{a.absent}</strong> absent</div></div></div>}</Async>
        </Card>
      </div>
      <div className="grid grid-2">
        <Card title="Coach comments">
          <Async state={perf}>{p => p.comments.length ? p.comments.map(c => <blockquote key={c.id} style={{ margin: '0 0 12px', paddingLeft: 12, borderLeft: '3px solid var(--mint)' }}><p style={{ margin: 0 }}>{c.text}</p><span className="muted">— {c.coach}, {fmtDate(c.date)}</span></blockquote>) : <Empty title="No comments yet" />}</Async>
        </Card>
        <Card title="My upcoming matches" pad={false}><Async state={matches}>{m => <UpcomingMatches matches={m} />}</Async></Card>
      </div>
    </>
  );
}
