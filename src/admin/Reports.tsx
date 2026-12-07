import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as api from '../lib/api';
import { BarChart, LineChart, Ring } from '../lib/charts';
import { Ratings } from '../lib/fide';
import { useBatchNames } from '../lib/batches';
import { downloadCsv, fmtDate, monthKey, monthTitle, shiftMonth, signed } from '../lib/format';
import { useSite } from '../lib/site';
import { useApi } from '../lib/useApi';
import { Async, Avatar, Badge, Card, Empty, Icon, Progress, SearchBox, Stat, Tabs, useToast } from '../lib/ui';

/* the PDF code (jsPDF) is a separate chunk, downloaded on the first click only */
const loadPdf = () => import('../lib/pdf');

function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const now = monthKey();
  return (
    <div className="row gap-s">
      <button className="icon-btn" onClick={() => onChange(shiftMonth(month, -1))} aria-label="Previous month"><Icon name="left" /></button>
      <strong style={{ minWidth: 140, textAlign: 'center' }}>{monthTitle(month)}</strong>
      <button className="icon-btn" onClick={() => onChange(shiftMonth(month, 1))} disabled={month >= now} aria-label="Next month"><Icon name="right" /></button>
    </div>
  );
}

/** busy flag + error toast around a PDF build */
function usePdf() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try { await fn(); } catch (e: any) { toast(e?.message ?? 'Could not create the PDF', 'error'); } finally { setBusy(null); }
  };
  return { busy, setBusy, run };
}

type ReportTab = 'academy' | 'students';

export default function ReportsPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') === 'students' ? 'students' : 'academy') as ReportTab;
  const [month, setMonth] = useState(monthKey());
  return (
    <>
      <div className="page-head">
        <div><h2>Reports</h2><p>Monthly academy summary and individual student reports – view, print or download as PDF.</p></div>
        <MonthPicker month={month} onChange={setMonth} />
      </div>
      <Tabs<ReportTab> tabs={[{ key: 'academy', label: 'Academy report' }, { key: 'students', label: 'Student reports' }]} value={tab}
        onChange={k => setParams(k === 'academy' ? {} : { tab: k }, { replace: true })} />
      {tab === 'academy' ? <AcademyReport month={month} /> : <StudentReports month={month} />}
    </>
  );
}

/* ───────── academy ───────── */
function AcademyReport({ month }: { month: string }) {
  const rep = useApi(() => api.getReportSummary(month), [month]);
  const { settings } = useSite();
  const pdf = usePdf();

  const exportCsv = () => {
    const r = rep.data!;
    downloadCsv(`academy-report-${month}.csv`, [
      ['Academy report', monthTitle(month)], [],
      ['Total classes', r.monthly.totalClasses], ['Students enrolled', r.monthly.enrolled], ['Average attendance %', r.monthly.avgAttendance],
      ['Average performance', r.monthly.avgPerformance], ['Assessments', r.monthly.assessments], ['Top performer', r.monthly.topPerformer], [],
      ['Student ID', 'Name', 'Attendance %'], ...r.attendance.perStudent.map(s => [s.id, s.name, s.percent]),
    ]);
  };

  return (
    <>
      <div className="toolbar">
        <button className="btn btn-primary" disabled={!rep.data || !!pdf.busy} onClick={() => pdf.run('academy', async () => (await loadPdf()).academyReportPdf(month, settings))}>
          <Icon name="download" />{pdf.busy ? 'Creating PDF…' : 'Download PDF'}
        </button>
        <button className="btn" onClick={exportCsv} disabled={!rep.data}><Icon name="download" />CSV</button>
        <button className="btn" onClick={() => window.print()}><Icon name="file" />Print</button>
      </div>
      <Async state={rep}>
        {r => (
          <>
            <div className="grid grid-4">
              <Stat icon="calendar" label="Classes held" value={r.monthly.totalClasses} sub={`${r.attendance.avgPresentPerDay} present per day`} />
              <Stat icon="users" tone="blue" label="Enrolled" value={r.monthly.enrolled} />
              <Stat icon="check" tone="amber" label="Avg attendance" value={`${r.monthly.avgAttendance}%`} />
              <Stat icon="activity" tone="pink" label="Avg performance" value={r.monthly.avgPerformance} sub={`${signed(r.performance.delta)} vs previous month`} />
            </div>
            <div className="grid grid-2">
              <Card title="Attendance by month"><BarChart data={r.attendance.monthly} /></Card>
              <Card title="Performance trend"><LineChart data={r.performance.trend} /></Card>
            </div>
            <div className="grid grid-3">
              <Card title={`Student attendance · ${monthTitle(month)}`} className="span-2" pad={false}>
                {!r.attendance.perStudent.length ? <Empty title="No students" /> : (
                  <div className="table-wrap"><table className="table"><tbody>
                    {[...r.attendance.perStudent].sort((a, b) => b.percent - a.percent).map(s => (
                      <tr key={s.id}>
                        <td><Link to={`/admin/students/${s.id}`} className="person" style={{ color: 'inherit', textDecoration: 'none' }}><Avatar name={s.name} photo={s.photo} size={32} /><div><strong>{s.name}</strong><span>{s.id}</span></div></Link></td>
                        <td style={{ width: '45%' }}><div className="row gap-s"><div className="grow"><Progress value={s.percent} /></div><strong>{s.percent}%</strong></div></td>
                      </tr>
                    ))}
                  </tbody></table></div>
                )}
              </Card>
              <Card title="Highlights">
                <dl className="kv" style={{ gridTemplateColumns: '1fr auto' }}>
                  <dt>Top performer</dt><dd>{r.monthly.topPerformer}</dd>
                  <dt>Assessments done</dt><dd>{r.monthly.assessments}</dd>
                  <dt>Below 75% attendance</dt><dd>{r.attendance.perStudent.filter(s => s.percent < 75).length} students</dd>
                </dl>
              </Card>
            </div>
          </>
        )}
      </Async>
    </>
  );
}

/* ───────── per student ───────── */
function StudentReports({ month }: { month: string }) {
  const students = useApi(() => api.getStudents());
  const summary = useApi(() => api.getReportSummary(month), [month]);
  const batchNames = useBatchNames();
  const { settings } = useSite();
  const pdf = usePdf();
  const [q, setQ] = useState('');
  const [batch, setBatch] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  const monthAtt = useMemo(() => new Map((summary.data?.attendance.perStudent ?? []).map(p => [p.id, p.percent])), [summary.data]);
  const list = useMemo(() => (students.data ?? []).filter(s => s.status === 'Active' && (!batch || s.batch === batch) &&
    (!q || `${s.name} ${s.id}`.toLowerCase().includes(q.toLowerCase()))), [students.data, batch, q]);

  const downloadAll = () => pdf.run('all', async () => {
    const { studentReportsPdf } = await loadPdf();
    await studentReportsPdf(list.map(s => s.id), month, settings, (d, n) => pdf.setBusy(`all:${d}/${n}`));
  });
  const one = (id: string) => pdf.run(id, async () => (await loadPdf()).studentReportsPdf([id], month, settings));

  return (
    <>
      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search student…" />
        <select className="input" value={batch} onChange={e => setBatch(e.target.value)} aria-label="Batch"><option value="">All batches</option>{batchNames.map(b => <option key={b}>{b}</option>)}</select>
        <div className="grow" />
        <button className="btn btn-primary" disabled={!list.length || !!pdf.busy} onClick={downloadAll}>
          <Icon name="download" />{pdf.busy?.startsWith('all') ? `Creating… ${pdf.busy.slice(4)}` : `All ${list.length} students (PDF)`}
        </button>
      </div>
      <p className="muted" style={{ margin: '-8px 0 0' }}>“All students” makes one PDF with a separate page for each student shown in the list – ready to print and hand out.</p>
      {selected && <StudentReportView key={selected + month} id={selected} initialMonth={month} onClose={() => setSelected(null)} showName />}
      <Card pad={false}>
        <Async state={students}>
          {() => !list.length ? <Empty icon="users" title="No active students" /> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Student</th><th>Batch</th><th>Level</th><th>Attendance · {monthTitle(month).split(' ')[0]}</th><th>Score</th><th>FIDE rating</th><th /></tr></thead>
              <tbody>{list.map(s => {
                const att = monthAtt.get(s.id);
                return (
                  <tr key={s.id} style={selected === s.id ? { background: 'color-mix(in srgb, var(--green) 6%, white)' } : undefined}>
                    <td><div className="person"><Avatar name={s.name} photo={s.photo} size={32} /><div><strong>{s.name}</strong><span>{s.id}</span></div></div></td>
                    <td className="nowrap">{s.batch}</td><td><Badge>{s.level}</Badge></td>
                    <td style={{ minWidth: 130 }}>{att === undefined ? '—' : <div className="row gap-s"><div className="grow"><Progress value={att} /></div><span className="small">{att}%</span></div>}</td>
                    <td><strong>{s.performance || '—'}</strong></td>
                    <td><Ratings p={s} empty="—" /></td>
                    <td className="actions">
                      <button className="btn btn-sm" onClick={() => setSelected(selected === s.id ? null : s.id)}><Icon name="eye" size={14} />{selected === s.id ? 'Hide' : 'View'}</button>{' '}
                      <button className="btn btn-sm" disabled={!!pdf.busy} onClick={() => one(s.id)}><Icon name="download" size={14} />{pdf.busy === s.id ? '…' : 'PDF'}</button>
                    </td>
                  </tr>
                );
              })}</tbody>
            </table></div>
          )}
        </Async>
      </Card>
    </>
  );
}

/** one student's monthly report (Reports page, student detail and student portal) – with Print and PDF */
export function StudentReportView({ id, initialMonth, onClose, showName }: { id: string; initialMonth?: string; onClose?: () => void; showName?: boolean }) {
  const [month, setMonth] = useState(initialMonth ?? monthKey());
  const rep = useApi(() => api.getStudentReport(id, month), [id, month]);
  const { settings } = useSite();
  const pdf = usePdf();
  return (
    <Card title={showName && rep.data ? `${rep.data.student.name} · monthly report` : 'Monthly report'} actions={<>
      <MonthPicker month={month} onChange={setMonth} />
      <button className="btn btn-sm btn-primary" disabled={!!pdf.busy} onClick={() => pdf.run('one', async () => (await loadPdf()).studentReportsPdf([id], month, settings))}>
        <Icon name="download" size={14} />{pdf.busy ? 'Creating…' : 'PDF'}
      </button>
      <button className="btn btn-sm" onClick={() => window.print()}><Icon name="file" size={14} />Print</button>
      {onClose && <button className="icon-btn" onClick={onClose} aria-label="Close report"><Icon name="x" /></button>}
    </>}>
      <Async state={rep}>
        {r => (
          <div className="grid grid-3">
            <div className="row gap" style={{ justifyContent: 'center' }}>
              <Ring value={r.percent} size={120} label="attendance" />
              <div><div><strong>{r.totalClasses}</strong> classes</div><div><strong>{r.present}</strong> present</div><div><strong>{r.absent}</strong> absent</div></div>
            </div>
            <div>
              <div className="stat-label">Score</div>
              <div className="stat-value">{r.performance.score}</div>
              <div className="row gap-s"><Badge>{r.performance.level}</Badge><span className="muted">{r.performance.previous !== null ? `${signed(r.performance.improvement)} vs previous` : 'first assessment'}</span></div>
            </div>
            <div>
              <div className="stat-label mb" style={{ marginBottom: 6 }}>Assessment history</div>
              {!r.history.length ? <span className="muted">No assessments yet</span> : r.history.map(h => (
                <div key={h.id} className="row between small" style={{ padding: '4px 0' }}>
                  <span>{fmtDate(h.date)}</span><span><strong>{h.score}</strong> {h.delta !== null && <span style={{ color: h.delta >= 0 ? 'var(--ok)' : 'var(--danger)' }}>{signed(h.delta)}</span>}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Async>
    </Card>
  );
}
