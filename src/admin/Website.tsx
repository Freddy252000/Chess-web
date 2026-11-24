import { FormEvent, ReactNode, useState } from 'react';
import { useParams } from 'react-router-dom';
import { cms, CmsResource, imgUrl } from '../lib/api';
import { fmtDate, todayISO } from '../lib/format';
import { useApi } from '../lib/useApi';
import { Async, Badge, Card, Empty, Field, Icon, ImageInput, Modal, useAction, useConfirm } from '../lib/ui';

type Row = Record<string, any> & { id: number };
type FieldDef = { key: string; label: string; type: 'text' | 'textarea' | 'longtext' | 'number' | 'select' | 'image' | 'bool' | 'date'; options?: string[]; required?: boolean; hint?: string; full?: boolean };
interface Config {
  title: string; singular: string; intro: string; publicPath?: (r: Row) => string;
  fields: FieldDef[]; defaults: Record<string, unknown>;
  columns: { label: string; render: (r: Row) => ReactNode }[];
  visible: (r: Row) => boolean; visibleKey: string;
}

const thumb = (src?: string) => src
  ? <img src={imgUrl(src)} alt="" style={{ width: 56, height: 40, objectFit: 'cover', borderRadius: 6 }} />
  : <span className="img-preview" style={{ width: 56, height: 40 }}><Icon name="image" size={16} /></span>;
const clip = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n)}…` : s);
const SORT: FieldDef = { key: 'sort', label: 'Display order', type: 'number', hint: 'Lower numbers show first' };

const CONFIG: Record<CmsResource, Config> = {
  programs: {
    title: 'Programs', singular: 'program', intro: 'Courses shown on the Programs page and the enroll form.', publicPath: () => '/programs',
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'level', label: 'Level', type: 'select', options: ['Beginner', 'Intermediate', 'Advanced', 'All levels'] },
      { key: 'ageGroup', label: 'Age group', type: 'text', hint: 'e.g. 8 – 14 years' },
      { key: 'fee', label: 'Fee', type: 'text', hint: 'e.g. ₹2,500 / month' },
      { key: 'schedule', label: 'Schedule', type: 'text', hint: 'e.g. Mon / Wed / Fri · 4–5:30 pm' },
      { key: 'duration', label: 'Duration', type: 'text', hint: 'e.g. 6 months' },
      { key: 'description', label: 'Description', type: 'textarea', full: true },
      { key: 'image', label: 'Cover image', type: 'image' }, SORT,
      { key: 'active', label: 'Show on website', type: 'bool' },
    ],
    defaults: { title: '', level: 'Beginner', ageGroup: '', fee: '', schedule: '', duration: '', description: '', image: null, sort: 0, active: true },
    columns: [
      { label: '', render: r => thumb(r.image) },
      { label: 'Program', render: r => <><strong>{r.title}</strong><div className="muted">{r.ageGroup}</div></> },
      { label: 'Level', render: r => <Badge>{r.level}</Badge> },
      { label: 'Schedule', render: r => <span className="small">{r.schedule}</span> },
      { label: 'Fee', render: r => r.fee },
    ],
    visible: r => r.active, visibleKey: 'active',
  },
  posts: {
    title: 'News & posts', singular: 'post', intro: 'Announcements, results and training tips for the News page.', publicPath: r => `/news/${r.slug}`,
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true, full: true },
      { key: 'category', label: 'Category', type: 'select', options: ['News', 'Announcement', 'Results', 'Training Tips', 'Events'] },
      { key: 'publishedAt', label: 'Publish date', type: 'date', hint: 'Future dates are hidden until that day' },
      { key: 'slug', label: 'URL slug', type: 'text', hint: 'Leave empty to create it from the title', full: true },
      { key: 'excerpt', label: 'Short summary', type: 'textarea', full: true },
      { key: 'body', label: 'Article text', type: 'longtext', full: true, hint: 'Blank lines start new paragraphs' },
      { key: 'cover', label: 'Cover image', type: 'image' },
      { key: 'published', label: 'Published', type: 'bool' },
    ],
    defaults: { title: '', category: 'News', publishedAt: todayISO(), slug: '', excerpt: '', body: '', cover: null, published: true },
    columns: [
      { label: '', render: r => thumb(r.cover) },
      { label: 'Title', render: r => <><strong>{r.title}</strong><div className="muted">/news/{r.slug}</div></> },
      { label: 'Category', render: r => <Badge tone="brown">{r.category}</Badge> },
      { label: 'Date', render: r => <span className="nowrap">{fmtDate(r.publishedAt)}</span> },
    ],
    visible: r => r.published, visibleKey: 'published',
  },
  gallery: {
    title: 'Gallery', singular: 'photo', intro: 'Photos from classes, camps and tournaments.', publicPath: () => '/gallery',
    fields: [{ key: 'image', label: 'Photo', type: 'image', required: true }, { key: 'title', label: 'Caption', type: 'text', full: true }, SORT, { key: 'active', label: 'Show on website', type: 'bool' }],
    defaults: { image: null, title: '', sort: 0, active: true },
    columns: [{ label: '', render: r => thumb(r.image) }, { label: 'Caption', render: r => r.title || <span className="muted">No caption</span> }],
    visible: r => r.active, visibleKey: 'active',
  },
  testimonials: {
    title: 'Testimonials', singular: 'testimonial', intro: 'Quotes from parents and students on the home and about pages.', publicPath: () => '/about',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'role', label: 'Role', type: 'text', hint: 'e.g. Parent of Arjun' },
      { key: 'text', label: 'Quote', type: 'textarea', required: true, full: true },
      { key: 'rating', label: 'Rating', type: 'select', options: ['5', '4', '3', '2', '1'] },
      SORT, { key: 'photo', label: 'Photo', type: 'image' }, { key: 'active', label: 'Show on website', type: 'bool' },
    ],
    defaults: { name: '', role: '', text: '', rating: 5, sort: 0, photo: null, active: true },
    columns: [
      { label: 'Name', render: r => <><strong>{r.name}</strong><div className="muted">{r.role}</div></> },
      { label: 'Quote', render: r => <span className="small">“{clip(r.text)}”</span> },
      { label: 'Rating', render: r => <span style={{ color: '#F59E0B' }}>{'★'.repeat(r.rating)}</span> },
    ],
    visible: r => r.active, visibleKey: 'active',
  },
  faqs: {
    title: 'FAQs', singular: 'question', intro: 'Questions shown on the About, Programs and Contact pages.', publicPath: () => '/contact',
    fields: [{ key: 'question', label: 'Question', type: 'text', required: true, full: true }, { key: 'answer', label: 'Answer', type: 'textarea', required: true, full: true }, SORT, { key: 'active', label: 'Show on website', type: 'bool' }],
    defaults: { question: '', answer: '', sort: 0, active: true },
    columns: [{ label: 'Question', render: r => <><strong>{r.question}</strong><div className="muted small">{clip(r.answer)}</div></> }],
    visible: r => r.active, visibleKey: 'active',
  },
};

export function ContentPage() {
  const { resource = 'programs' } = useParams();
  const key = (resource in CONFIG ? resource : 'programs') as CmsResource;
  return <ContentManager key={key} resource={key} />;
}

function ContentManager({ resource }: { resource: CmsResource }) {
  const c = CONFIG[resource];
  const rows = useApi(() => cms.list<Row>(resource), [resource]);
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const confirm = useConfirm();
  const { run } = useAction();

  const toggle = async (r: Row) => {
    const n = await run(() => cms.update<Row>(resource, r.id, { [c.visibleKey]: !c.visible(r) }), c.visible(r) ? 'Hidden from website' : 'Now visible on website');
    if (n) rows.setData(rows.data!.map(x => (x.id === n.id ? n : x)));
  };
  const remove = async (r: Row) => {
    if (!await confirm({ title: `Delete ${c.singular}?`, message: 'This permanently removes it from the website.', confirm: 'Delete', danger: true })) return;
    if (await run(() => cms.remove(resource, r.id), 'Deleted') !== undefined) rows.reload();
  };

  return (
    <>
      <div className="page-head">
        <div><h2>{c.title}</h2><p>{c.intro}</p></div>
        <button className="btn btn-primary" onClick={() => setEditing('new')}><Icon name="plus" />Add {c.singular}</button>
      </div>
      <Card pad={false}>
        <Async state={rows}>
          {list => !list.length ? <Empty icon="file" title={`No ${c.title.toLowerCase()} yet`} /> : (
            <div className="table-wrap"><table className="table">
              <thead><tr>{c.columns.map((col, i) => <th key={i}>{col.label}</th>)}<th>Visibility</th><th /></tr></thead>
              <tbody>{list.map(r => (
                <tr key={r.id}>
                  {c.columns.map((col, i) => <td key={i}>{col.render(r)}</td>)}
                  <td><button className="btn btn-sm btn-ghost" onClick={() => toggle(r)} title="Toggle visibility"><Badge>{c.visible(r) ? (resource === 'posts' ? 'Published' : 'Visible') : (resource === 'posts' ? 'Draft' : 'Hidden')}</Badge></button></td>
                  <td className="actions">
                    {c.publicPath && c.visible(r) && <a className="icon-btn" href={c.publicPath(r)} target="_blank" rel="noreferrer" title="View on website"><Icon name="external" /></a>}
                    <button className="icon-btn" title="Edit" onClick={() => setEditing(r)}><Icon name="edit" /></button>
                    <button className="icon-btn danger" title="Delete" onClick={() => remove(r)}><Icon name="trash" /></button>
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Async>
      </Card>
      {editing && <ContentForm resource={resource} row={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); rows.reload(); }} />}
    </>
  );
}

function ContentForm({ resource, row, onClose, onSaved }: { resource: CmsResource; row?: Row; onClose: () => void; onSaved: () => void }) {
  const c = CONFIG[resource];
  const [f, setF] = useState<Record<string, any>>(() => ({ ...c.defaults, ...(row ?? {}) }));
  const { busy, run } = useAction();
  const set = (k: string, v: unknown) => setF(x => ({ ...x, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = {};
    for (const fd of c.fields) {
      let v = f[fd.key];
      if (fd.type === 'number' || fd.key === 'rating') v = Number(v) || 0;
      if (fd.type === 'image') v = v || null;
      if (fd.key === 'slug' && !v) { if (!row) continue; v = ''; }
      body[fd.key] = v;
    }
    if (c.fields.some(fd => fd.type === 'image' && fd.required && !body[fd.key])) return void run(async () => { throw new Error('Please upload an image'); });
    const r = await run(() => (row ? cms.update(resource, row.id, body) : cms.create(resource, body)), row ? 'Saved' : `${c.singular[0].toUpperCase()}${c.singular.slice(1)} added`);
    if (r) onSaved();
  };

  return (
    <Modal title={`${row ? 'Edit' : 'Add'} ${c.singular}`} onClose={onClose} wide
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="cms-form" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></>}>
      <form id="cms-form" className="form-grid" onSubmit={submit}>
        {c.fields.map(fd => {
          const v = f[fd.key];
          if (fd.type === 'image') return <ImageInput key={fd.key} label={fd.label + (fd.required ? ' *' : '')} value={v} onChange={u => set(fd.key, u)} />;
          if (fd.type === 'bool') return <label key={fd.key} className="check field full"><input type="checkbox" checked={!!v} onChange={e => set(fd.key, e.target.checked)} />{fd.label}</label>;
          const label = fd.label + (fd.required ? ' *' : '');
          const common = { value: v ?? '', required: fd.required, onChange: (e: { target: { value: string } }) => set(fd.key, e.target.value) };
          return (
            <Field key={fd.key} label={label} hint={fd.hint} full={fd.full}>
              {fd.type === 'select' ? <select {...common} value={String(v)}>{fd.options!.map(o => <option key={o}>{o}</option>)}</select>
                : fd.type === 'textarea' ? <textarea {...common} rows={3} />
                : fd.type === 'longtext' ? <textarea {...common} rows={12} />
                : <input {...common} type={fd.type === 'number' ? 'number' : fd.type === 'date' ? 'date' : 'text'} />}
            </Field>
          );
        })}
      </form>
    </Modal>
  );
}

