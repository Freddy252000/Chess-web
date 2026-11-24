import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { imgUrl, pub } from '../lib/api';
import { fmtDate, fmtTime, MONTHS } from '../lib/format';
import { Avatar, Badge, Field, Icon } from '../lib/ui';
import type { Coach, Post, Program, PublicEvent, Testimonial } from '../lib/types';
import { fideUrl, Ratings } from '../lib/fide';

const LEVEL_ICON: Record<string, string> = { Beginner: '♟', Intermediate: '♞', Advanced: '♛', 'All levels': '♜' };

export function ProgramCard({ p, cta = true }: { p: Program; cta?: boolean }) {
  return (
    <article className="program">
      <div className="program-cover">{p.image ? <img src={imgUrl(p.image)} alt="" /> : <span aria-hidden="true">{LEVEL_ICON[p.level] ?? '♚'}</span>}</div>
      <div className="program-body">
        <div className="row gap-s"><Badge>{p.level}</Badge>{p.ageGroup && <Badge tone="brown">{p.ageGroup}</Badge>}</div>
        <h3>{p.title}</h3>
        <p>{p.description}</p>
        <div className="program-meta">
          {p.schedule && <div><Icon name="calendar" size={15} />{p.schedule}</div>}
          {p.duration && <div><Icon name="clock" size={15} />{p.duration}</div>}
          <div className="row between">
            {p.fee ? <span className="program-fee">{p.fee}</span> : <span />}
            {cta && <Link to={`/enroll?program=${encodeURIComponent(p.title)}`} className="btn btn-sm btn-primary">Enroll</Link>}
          </div>
        </div>
      </div>
    </article>
  );
}

export function CoachCard({ c }: { c: Coach }) {
  return (
    <article className="coach">
      <Avatar name={c.name} photo={c.photo} size={104} />
      <h3>{c.name}</h3>
      <div className="muted">Coach · {c.batch}</div>
      {c.joined && <div className="muted">With us since {c.joined}</div>}
      {!!(c.ratingStd || c.ratingRpd || c.ratingBlz) && <div style={{ display: 'flex', justifyContent: 'center', marginTop: 10 }}><Ratings p={c} /></div>}
      {c.fideId && <a className="small" href={fideUrl(c.fideId)} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 8 }}>FIDE profile ↗</a>}
    </article>
  );
}

export function EventCard({ e }: { e: PublicEvent }) {
  const [, m, d] = e.date.split('-');
  return (
    <article className="event">
      <div className="event-date"><strong>{+d}</strong><span>{MONTHS[+m - 1]} {e.date.slice(0, 4)}</span></div>
      <div>
        <h3>{e.name}</h3>
        <div className="event-meta">
          <span><Icon name="trophy" size={14} />{e.type}</span>
          {e.venue && <span><Icon name="pin" size={14} />{e.venue}</span>}
          <span><Icon name="clock" size={14} />{fmtTime(e.startTime)}{e.endTime && ` – ${fmtTime(e.endTime)}`}</span>
          <span><Icon name="users" size={14} />{e.players} players</span>
        </div>
        {!!e.podium.length && (
          <div className="podium">
            {e.podium.map(p => <span key={p.name} className="medal">{p.rank.startsWith('1') ? '🥇' : p.rank.startsWith('2') ? '🥈' : '🥉'} {p.name} · {p.points}</span>)}
          </div>
        )}
      </div>
      <Badge>{e.status}</Badge>
    </article>
  );
}

export function PostCard({ p }: { p: Post }) {
  return (
    <Link to={`/news/${p.slug}`} className="post-card">
      <div className="post-cover">{p.cover ? <img src={imgUrl(p.cover)} alt="" /> : <span aria-hidden="true">♝</span>}</div>
      <div className="program-body">
        <div className="row gap-s"><Badge tone="brown">{p.category}</Badge><span className="muted">{fmtDate(p.publishedAt)}</span></div>
        <h3>{p.title}</h3>
        <p>{p.excerpt}</p>
        <span className="small" style={{ color: 'var(--green-mid)', fontWeight: 600, marginTop: 'auto' }}>Read more →</span>
      </div>
    </Link>
  );
}

export function QuoteCard({ t }: { t: Testimonial }) {
  return (
    <figure className="quote" style={{ margin: 0 }}>
      <div className="stars" aria-label={`${t.rating} out of 5 stars`}>{Array.from({ length: 5 }, (_, i) => <span key={i} style={{ opacity: i < t.rating ? 1 : .25 }}>★</span>)}</div>
      <blockquote style={{ margin: 0 }}><p>“{t.text}”</p></blockquote>
      <figcaption className="person"><Avatar name={t.name} photo={t.photo} size={40} /><div><strong>{t.name}</strong><span>{t.role}</span></div></figcaption>
    </figure>
  );
}

/** contact or admission form → POST /api/public/enquiries (shows up in Admin → Enquiries) */
export function EnquiryForm({ type, programs = [], defaultProgram = '' }: { type: 'contact' | 'admission'; programs?: string[]; defaultProgram?: string }) {
  const empty = { name: '', email: '', phone: '', studentName: '', studentAge: '', program: defaultProgram, message: '', website: '' };
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!f.email && !f.phone) return setError('Please give an email or a phone number so we can reach you.');
    setBusy(true);
    try {
      await pub.enquire({ ...f, type, studentAge: f.studentAge ? Number(f.studentAge) : null });
      setSent(true); setF(empty);
    } catch (err: any) {
      setError(err.message.replace(/^\w+: /, ''));
    } finally { setBusy(false); }
  };

  if (sent) return (
    <div className="success-box">
      <span className="stat-icon tone-green"><Icon name="check" size={28} /></span>
      <h3>Thank you!</h3>
      <p className="muted">{type === 'admission' ? 'We received your admission request and will call you to book a free trial class.' : 'Your message has been sent. We will get back to you soon.'}</p>
      <button className="btn" onClick={() => setSent(false)}>Send another</button>
    </div>
  );

  return (
    <form onSubmit={submit} className="form-grid" noValidate>
      <Field label={type === 'admission' ? 'Parent / guardian name *' : 'Your name *'}><input value={f.name} onChange={set('name')} required autoComplete="name" /></Field>
      <Field label="Phone"><input value={f.phone} onChange={set('phone')} type="tel" autoComplete="tel" /></Field>
      <Field label="Email" full={type === 'contact'}><input value={f.email} onChange={set('email')} type="email" autoComplete="email" /></Field>
      {type === 'admission' && <>
        <Field label="Student name *"><input value={f.studentName} onChange={set('studentName')} required /></Field>
        <Field label="Student age"><input value={f.studentAge} onChange={set('studentAge')} type="number" min={3} max={99} /></Field>
        <Field label="Program" full>
          <select value={f.program} onChange={set('program')}>
            <option value="">Not sure – please advise</option>
            {programs.map(p => <option key={p}>{p}</option>)}
          </select>
        </Field>
      </>}
      <Field label={type === 'admission' ? 'Chess experience / questions' : 'Message *'} full>
        <textarea value={f.message} onChange={set('message')} rows={4} />
      </Field>
      {/* honeypot – hidden from people, bots fill it */}
      <input className="sr-only" tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} aria-hidden="true" />
      {error && <div className="form-error field full" role="alert">{error}</div>}
      <div className="field full"><button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Sending…' : type === 'admission' ? 'Request a free trial' : 'Send message'}</button></div>
    </form>
  );
}
