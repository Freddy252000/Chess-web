import { useEffect, useState } from 'react';
import * as api from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtDate, todayISO } from '../lib/format';
import { batchesOf, useBatchNames } from '../lib/batches';
import { useApi } from '../lib/useApi';
import { Async, Avatar, Badge, Card, Empty, Field, Icon, Stat, useAction } from '../lib/ui';

/** mark attendance per date & batch (admin: any batch, staff: their own batches) */
export default function AttendancePage() {
  const { user } = useAuth();
  const me = useApi(async () => (user?.role === 'staff' ? api.getStaffMember(user.refId) : null), [user?.refId]);
  const all = useBatchNames();
  const batches = user?.role === 'staff' ? batchesOf(me.data?.batch) : all;
  const [date, setDate] = useState(todayISO());
  const [batch, setBatch] = useState('');
  useEffect(() => { if (!batch && batches.length) setBatch(batches[0]); }, [batches, batch]);

  const day = useApi(async () => (batch ? api.getDayAttendance(date, batch) : null), [date, batch]);
  const [marks, setMarks] = useState<Record<string, boolean | null>>({});
  useEffect(() => { if (day.data) setMarks(Object.fromEntries(day.data.students.map(s => [s.id, s.present]))); }, [day.data]);
  const { busy, run } = useAction();

  const students = day.data?.students ?? [];
  const vals = Object.values(marks);
  const present = vals.filter(v => v === true).length, absent = vals.filter(v => v === false).length, unmarked = vals.filter(v => v === null).length;
  const setAll = (v: boolean) => setMarks(Object.fromEntries(students.map(s => [s.id, v])));
  const save = async () => {
    const records = students.filter(s => marks[s.id] !== null && marks[s.id] !== undefined).map(s => ({ studentId: s.id, present: !!marks[s.id] }));
    if (await run(() => api.saveAttendance(date, batch, records), `Attendance saved for ${records.length} students`) !== undefined) day.reload();
  };

  return (
    <>
      <div className="page-head"><div><h2>Attendance</h2><p>Mark who attended class. You can correct past days at any time.</p></div></div>
      <Card>
        <div className="toolbar" style={{ alignItems: 'flex-end' }}>
          <Field label="Date"><input type="date" value={date} max={todayISO()} onChange={e => setDate(e.target.value || todayISO())} /></Field>
          <Field label="Batch">
            <select value={batch} onChange={e => setBatch(e.target.value)}>{batches.map(b => <option key={b}>{b}</option>)}</select>
          </Field>
          <div className="grow" />
          <button className="btn" onClick={() => setAll(true)} disabled={!students.length}><Icon name="check" />All present</button>
          <button className="btn" onClick={() => setAll(false)} disabled={!students.length}><Icon name="x" />All absent</button>
        </div>
      </Card>
      {!batches.length && !me.loading ? <Empty icon="calendar" title="You have no batches assigned" /> : (
        <>
          <div className="grid grid-4">
            <Stat icon="users" label="Students" value={students.length} sub={`${batch} · ${fmtDate(date)}`} />
            <Stat icon="check" tone="green" label="Present" value={present} />
            <Stat icon="x" tone="red" label="Absent" value={absent} />
            <Stat icon="clock" tone="gray" label="Not marked" value={unmarked} sub={day.data?.marked ? 'Previously saved' : 'Not saved yet'} />
          </div>
          <Card pad={false} title={`${batch} – ${fmtDate(date)}`} actions={<button className="btn btn-primary" onClick={save} disabled={busy || !students.length || present + absent === 0}>{busy ? 'Saving…' : 'Save attendance'}</button>}>
            <div style={{ height: 12 }} />
            <Async state={day}>
              {() => !students.length ? <Empty icon="users" title="No active students in this batch" /> : (
                <div className="list">
                  {students.map(s => (
                    <div key={s.id} className="list-item">
                      <Avatar name={s.name} photo={s.photo} />
                      <div className="grow"><strong>{s.name}</strong><div className="muted">{s.id}</div></div>
                      {marks[s.id] === null && <Badge tone="gray">Not marked</Badge>}
                      <div className="att-toggle" role="group" aria-label={`Attendance for ${s.name}`}>
                        <button className={marks[s.id] === true ? 'on-present' : ''} onClick={() => setMarks(m => ({ ...m, [s.id]: true }))}>Present</button>
                        <button className={marks[s.id] === false ? 'on-absent' : ''} onClick={() => setMarks(m => ({ ...m, [s.id]: false }))}>Absent</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Async>
          </Card>
        </>
      )}
    </>
  );
}
