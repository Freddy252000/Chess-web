import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../lib/api';
import { downloadCsv, timeAgo, todayISO } from '../lib/format';
import { useApi } from '../lib/useApi';
import { Async, Badge, Card, Empty, Field, Icon, Modal, SearchBox, Tabs, useAction, useConfirm } from '../lib/ui';
import type { Enquiry, EnquiryStatus } from '../lib/types';
import { StudentForm } from './Students';

const STATUSES: EnquiryStatus[] = ['New', 'Contacted', 'Enrolled', 'Closed'];

/** messages and admission requests sent from the website */
export default function EnquiriesPage() {
  const enq = useApi(() => api.cms.enquiries());
  const [tab, setTab] = useState<'all' | EnquiryStatus>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Enquiry | null>(null);
  const all = enq.data ?? [];
  const list = useMemo(() => all.filter(e => (tab === 'all' || e.status === tab) &&
    (!q || `${e.name} ${e.email} ${e.phone} ${e.studentName} ${e.message}`.toLowerCase().includes(q.toLowerCase()))), [all, tab, q]);
  const update = (e: Enquiry) => { enq.setData(all.map(x => (x.id === e.id ? e : x))); setOpen(e); };

  return (
    <>
      <div className="page-head">
        <div><h2>Enquiries</h2><p>Contact messages and admission requests from the website.</p></div>
        <button className="btn" disabled={!list.length} onClick={() => downloadCsv(`enquiries-${todayISO()}.csv`, [
          ['Date', 'Type', 'Status', 'Name', 'Phone', 'Email', 'Student', 'Age', 'Program', 'Message', 'Notes'],
          ...list.map(e => [e.createdAt.slice(0, 10), e.type, e.status, e.name, e.phone, e.email, e.studentName, e.studentAge, e.program, e.message, e.notes])])}>
          <Icon name="download" />Export CSV
        </button>
      </div>
      <div className="toolbar">
        <Tabs tabs={[{ key: 'all' as const, label: `All (${all.length})` }, ...STATUSES.map(s => ({ key: s, label: `${s} (${all.filter(e => e.status === s).length})` }))]} value={tab} onChange={setTab} />
        <SearchBox value={q} onChange={setQ} placeholder="Search enquiries…" />
      </div>
      <Card pad={false}>
        <Async state={enq}>
          {() => !list.length ? <Empty icon="inbox" title="No enquiries here">Messages sent from the website contact and enroll forms show up here.</Empty> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>From</th><th>Type</th><th>Student / message</th><th>Received</th><th>Status</th></tr></thead>
              <tbody>{list.map(e => (
                <tr key={e.id} className="clickable" onClick={() => setOpen(e)} style={e.status === 'New' ? { fontWeight: 600 } : undefined}>
                  <td><div>{e.name}</div><div className="muted">{e.phone || e.email}</div></td>
                  <td><Badge tone={e.type === 'admission' ? 'green' : 'blue'}>{e.type}</Badge></td>
                  <td style={{ maxWidth: 360 }}>{e.type === 'admission' && <div>{e.studentName}{e.studentAge ? `, ${e.studentAge} yrs` : ''}{e.program && ` · ${e.program}`}</div>}<div className="muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.message || '—'}</div></td>
                  <td className="nowrap">{timeAgo(e.createdAt)}</td>
                  <td><Badge>{e.status}</Badge></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Async>
      </Card>
      {open && <EnquiryModal e={open} onClose={() => setOpen(null)} onUpdated={update} onDeleted={() => { setOpen(null); enq.reload(); }} />}
    </>
  );
}

function EnquiryModal({ e, onClose, onUpdated, onDeleted }: { e: Enquiry; onClose: () => void; onUpdated: (e: Enquiry) => void; onDeleted: () => void }) {
  const [notes, setNotes] = useState(e.notes);
  const [convert, setConvert] = useState(false);
  const { busy, run } = useAction();
  const confirm = useConfirm();
  const nav = useNavigate();
  const save = async (patch: { status?: EnquiryStatus; notes?: string }, msg: string) => {
    const r = await run(() => api.cms.updateEnquiry(e.id, patch), msg);
    if (r) onUpdated(r);
  };
  const remove = async () => {
    if (!await confirm({ title: 'Delete enquiry?', message: `The enquiry from ${e.name} will be permanently deleted.`, confirm: 'Delete', danger: true })) return;
    if (await run(() => api.cms.deleteEnquiry(e.id), 'Enquiry deleted') !== undefined) onDeleted();
  };

  if (convert) return (
    <StudentForm onClose={() => setConvert(false)}
      prefill={{ name: e.studentName || e.name, parent: e.studentName ? e.name : '', parentPhone: e.phone, email: e.email,
        level: e.program.match(/Intermediate|Advanced|Elite/) ? (e.program.includes('Intermediate') ? 'Intermediate' : 'Advanced') : 'Beginner' }}
      onSaved={async s => { await api.cms.updateEnquiry(e.id, { status: 'Enrolled', notes: `${notes}\nEnrolled as ${s.id}`.trim() }).catch(() => {}); nav(`/admin/students/${s.id}`); }} />
  );

  return (
    <Modal title={e.type === 'admission' ? 'Admission request' : 'Website message'} onClose={onClose} wide
      footer={<>
        <button className="btn btn-ghost" style={{ color: 'var(--danger)', marginRight: 'auto' }} onClick={remove}><Icon name="trash" />Delete</button>
        {e.type === 'admission' && e.status !== 'Enrolled' && <button className="btn" onClick={() => setConvert(true)}><Icon name="plus" />Create student</button>}
        <button className="btn btn-primary" disabled={busy || notes === e.notes} onClick={() => save({ notes }, 'Notes saved')}>Save notes</button>
      </>}>
      <div className="grid grid-2">
        <dl className="kv" style={{ gridTemplateColumns: '110px 1fr' }}>
          <dt>Name</dt><dd>{e.name}</dd>
          <dt>Phone</dt><dd>{e.phone ? <a href={`tel:${e.phone.replace(/\s/g, '')}`}>{e.phone}</a> : '—'}</dd>
          <dt>Email</dt><dd>{e.email ? <a href={`mailto:${e.email}`}>{e.email}</a> : '—'}</dd>
          <dt>Received</dt><dd>{new Date(e.createdAt).toLocaleString()}</dd>
        </dl>
        {e.type === 'admission' && (
          <dl className="kv" style={{ gridTemplateColumns: '110px 1fr' }}>
            <dt>Student</dt><dd>{e.studentName || '—'}</dd><dt>Age</dt><dd>{e.studentAge ?? '—'}</dd><dt>Program</dt><dd>{e.program || 'Not sure'}</dd>
          </dl>
        )}
      </div>
      <div className="card card-body mt" style={{ background: 'var(--input)', boxShadow: 'none' }}><div className="pre">{e.message || <span className="muted">No message</span>}</div></div>
      <div className="mt">
        <span className="field-label">Status</span>
        <div className="chip-select" style={{ marginTop: 6 }}>
          {STATUSES.map(s => <button key={s} className={`chip ${e.status === s ? 'on' : ''}`} disabled={busy} onClick={() => s !== e.status && save({ status: s }, `Marked as ${s}`)}>{s}</button>)}
        </div>
      </div>
      <div className="mt"><Field label="Internal notes" full><textarea value={notes} onChange={ev => setNotes(ev.target.value)} placeholder="Called on Monday, trial booked for Saturday…" /></Field></div>
    </Modal>
  );
}
