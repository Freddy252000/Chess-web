import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../lib/api';
import { useApi } from '../lib/useApi';
import { Async, Card, Empty, Field, Icon, Modal, useAction, useConfirm } from '../lib/ui';
import type { Batch } from '../lib/types';

/** admin: create, rename and delete batches – every batch dropdown in the panel uses this list */
export default function BatchesPage() {
  const batches = useApi(api.getBatches);
  const [edit, setEdit] = useState<Batch | 'new' | null>(null);
  const confirm = useConfirm();
  const { run } = useAction();

  const remove = async (b: Batch) => {
    if (!await confirm({ title: `Delete ${b.name}?`, message: 'The batch is removed from the list. This only works when no student or staff member is in it.', confirm: 'Delete', danger: true })) return;
    const r = await run(() => api.deleteBatch(b.name), `${b.name} deleted`);
    if (r) batches.setData(r);
  };

  return (
    <>
      <div className="page-head">
        <div><h2>Batches</h2><p>Create the batches your academy runs. Students, staff, attendance and reports use this list.</p></div>
        <button className="btn btn-primary" onClick={() => setEdit('new')}><Icon name="check" size={16} />Add batch</button>
      </div>
      <Card pad={false}>
        <Async state={batches}>
          {list => !list.length ? <Empty icon="target" title="No batches yet">Add your first batch to start placing students.</Empty> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Batch</th><th>Active students</th><th>Active staff</th><th /></tr></thead>
              <tbody>{list.map(b => (
                <tr key={b.name}>
                  <td><strong>{b.name}</strong></td>
                  <td><Link to={`/admin/students?batch=${encodeURIComponent(b.name)}`}>{b.students}</Link></td>
                  <td>{b.staff}</td>
                  <td className="actions">
                    <button className="btn btn-sm" onClick={() => setEdit(b)}>Rename</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => remove(b)} disabled={b.students > 0 || b.staff > 0}
                      title={b.students || b.staff ? 'Move its students and staff to another batch first' : undefined}>Delete</button>
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Async>
      </Card>
      {edit && <BatchModal batch={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} onSaved={list => { batches.setData(list); setEdit(null); }} />}
    </>
  );
}

function BatchModal({ batch, onClose, onSaved }: { batch?: Batch; onClose: () => void; onSaved: (list: Batch[]) => void }) {
  const [name, setName] = useState(batch?.name ?? '');
  const { busy, run } = useAction();
  const clean = name.trim();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await run(() => (batch ? api.renameBatch(batch.name, clean) : api.addBatch(clean)), batch ? 'Batch renamed' : `${clean} added`);
    if (r) onSaved(r);
  };
  return (
    <Modal title={batch ? `Rename ${batch.name}` : 'Add batch'} onClose={onClose}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="batch-form" disabled={busy || !clean || clean.includes(',')}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <form id="batch-form" className="form-grid" onSubmit={submit}>
        <Field label="Batch name" hint="e.g. Batch E, Saturday Kids, Advanced Evening" full>
          <input value={name} onChange={e => setName(e.target.value)} maxLength={40} autoFocus required />
        </Field>
        {clean.includes(',') && <div className="form-error field full">A batch name cannot contain a comma.</div>}
        {batch && <p className="muted field full" style={{ margin: 0 }}>Every student and staff member in {batch.name} moves to the new name.</p>}
      </form>
    </Modal>
  );
}
