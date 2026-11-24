import { ReactNode, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { imgUrl, pub } from '../lib/api';
import { fmtDate } from '../lib/format';
import { useApi } from '../lib/useApi';
import { Async, Badge, Empty, Icon, Spinner, Tabs } from '../lib/ui';
import { useSite, usePageTitle } from './SiteLayout';
import { CoachCard, EnquiryForm, EventCard, PostCard, ProgramCard, QuoteCard } from './parts';

function PageHero({ title, sub, crumb }: { title: string; sub?: ReactNode; crumb?: ReactNode }) {
  return (
    <section className="page-hero">
      <div className="container">
        <div className="crumbs"><Link to="/">Home</Link> / {crumb ?? title}</div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
    </section>
  );
}

function Faqs() {
  const faqs = useApi(pub.faqs);
  if (!faqs.data?.length) return null;
  return (
    <section className="section alt">
      <div className="container" style={{ maxWidth: 820 }}>
        <div className="section-head"><span className="eyebrow">FAQ</span><h2>Frequently asked questions</h2></div>
        {faqs.data.map(f => <details key={f.id} className="faq"><summary>{f.question}</summary><p className="pre">{f.answer}</p></details>)}
      </div>
    </section>
  );
}

/* ───────── About ───────── */
export function About() {
  usePageTitle('About');
  const { settings: s, stats } = useSite();
  const quotes = useApi(pub.testimonials);
  return (
    <>
      <PageHero title={s.aboutTitle || 'About us'} sub={s.tagline} crumb="About" />
      <section className="section">
        <div className="container grid grid-2" style={{ alignItems: 'center', gap: 48 }}>
          <div>
            <span className="eyebrow">Our story</span>
            <h2 style={{ fontFamily: 'var(--display)', fontSize: 34, marginBottom: 16 }}>Teaching strategic thinking since {s.foundedYear}</h2>
            <p className="pre" style={{ color: 'var(--text2)', fontSize: 17 }}>{s.aboutText}</p>
          </div>
          <div className="grid grid-2">
            <div className="feature"><span className="stat-icon tone-green"><Icon name="target" /></span><h3>Mission</h3><p>{s.mission}</p></div>
            <div className="feature"><span className="stat-icon tone-brown"><Icon name="eye" /></span><h3>Vision</h3><p>{s.vision}</p></div>
            <div className="feature"><span className="stat-icon tone-blue"><Icon name="users" /></span><h3>{stats.students}+</h3><p>Active students</p></div>
            <div className="feature"><span className="stat-icon tone-amber"><Icon name="trophy" /></span><h3>{stats.events}</h3><p>Tournaments & events</p></div>
          </div>
        </div>
      </section>
      {!!quotes.data?.length && (
        <section className="section alt">
          <div className="container">
            <div className="section-head"><h2>What families say</h2></div>
            <div className="grid grid-3">{quotes.data.map(t => <QuoteCard key={t.id} t={t} />)}</div>
          </div>
        </section>
      )}
      <Faqs />
    </>
  );
}

/* ───────── Programs ───────── */
export function Programs() {
  usePageTitle('Programs');
  const programs = useApi(pub.programs);
  const [level, setLevel] = useState('All');
  return (
    <>
      <PageHero title="Programs" sub="Structured courses for every age and level. All new students start with a free trial class." />
      <section className="section">
        <div className="container">
          <Async state={programs}>
            {list => {
              const levels = ['All', ...new Set(list.map(p => p.level))];
              const shown = level === 'All' ? list : list.filter(p => p.level === level);
              return list.length ? <>
                <div className="center mb"><Tabs tabs={levels.map(l => ({ key: l, label: l }))} value={level} onChange={setLevel} /></div>
                <div className="grid grid-3">{shown.map(p => <ProgramCard key={p.id} p={p} />)}</div>
              </> : <Empty icon="book" title="Programs will be announced soon" />;
            }}
          </Async>
        </div>
      </section>
      <Faqs />
    </>
  );
}

/* ───────── Coaches ───────── */
export function Coaches() {
  usePageTitle('Coaches');
  const coaches = useApi(pub.coaches);
  return (
    <>
      <PageHero title="Our coaches" sub="Experienced players who love teaching." />
      <section className="section">
        <div className="container">
          <Async state={coaches}>{list => list.length ? <div className="grid grid-3">{list.map(c => <CoachCard key={c.id} c={c} />)}</div> : <Empty icon="users" title="Coach profiles coming soon" />}</Async>
        </div>
      </section>
    </>
  );
}

/* ───────── Tournaments ───────── */
export function Tournaments() {
  usePageTitle('Tournaments');
  const events = useApi(pub.events);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  return (
    <>
      <PageHero title="Tournaments & events" sub="Where our students put their training into practice." />
      <section className="section">
        <div className="container" style={{ maxWidth: 940 }}>
          <div className="center mb"><Tabs tabs={[{ key: 'upcoming', label: 'Upcoming' }, { key: 'past', label: 'Results' }]} value={tab} onChange={setTab} /></div>
          <Async state={events}>
            {d => d[tab].length
              ? <div className="grid">{d[tab].map(e => <EventCard key={e.id} e={e} />)}</div>
              : <Empty icon="trophy" title={tab === 'upcoming' ? 'No upcoming events right now' : 'No results yet'}>Check back soon.</Empty>}
          </Async>
        </div>
      </section>
    </>
  );
}

/* ───────── News ───────── */
export function News() {
  usePageTitle('News');
  const posts = useApi(() => pub.posts());
  return (
    <>
      <PageHero title="News & training tips" sub="Results, announcements and advice from our coaches." crumb="News" />
      <section className="section">
        <div className="container">
          <Async state={posts}>{list => list.length ? <div className="grid grid-3">{list.map(p => <PostCard key={p.id} p={p} />)}</div> : <Empty icon="file" title="No posts yet" />}</Async>
        </div>
      </section>
    </>
  );
}

export function PostPage() {
  const { slug = '' } = useParams();
  const post = useApi(() => pub.post(slug), [slug]);
  usePageTitle(post.data?.title ?? 'News');
  if (post.error) return <NotFound />;
  if (!post.data) return <Spinner />;
  const p = post.data;
  return (
    <>
      <PageHero title={p.title} sub={<span className="row gap-s"><Badge tone="brown">{p.category}</Badge>{fmtDate(p.publishedAt)}</span>} crumb={<Link to="/news">News</Link>} />
      <section className="section">
        <article className="article container">
          {p.cover && <img className="cover" src={imgUrl(p.cover)} alt="" />}
          <div className="pre">{p.body}</div>
          <div className="mt"><Link to="/news" className="btn">← All news</Link></div>
        </article>
      </section>
    </>
  );
}

/* ───────── Gallery ───────── */
export function Gallery() {
  usePageTitle('Gallery');
  const gallery = useApi(pub.gallery);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <PageHero title="Gallery" sub="Moments from classes, camps and tournaments." />
      <section className="section">
        <div className="container">
          <Async state={gallery}>
            {list => list.length ? (
              <div className="gallery">
                {list.map(g => (
                  <figure key={g.id} onClick={() => setOpen(g.image)}>
                    <img src={imgUrl(g.image)} alt={g.title} loading="lazy" />
                    {g.title && <figcaption>{g.title}</figcaption>}
                  </figure>
                ))}
              </div>
            ) : <Empty icon="image" title="Photos coming soon" />}
          </Async>
        </div>
      </section>
      {open && <div className="lightbox" onClick={() => setOpen(null)} role="dialog" aria-label="Photo"><img src={imgUrl(open)} alt="" /></div>}
    </>
  );
}

/* ───────── Contact & Enroll ───────── */
function ContactCards() {
  const { settings: s } = useSite();
  return (
    <div className="grid">
      {s.phone && <div className="contact-card"><span className="stat-icon tone-green"><Icon name="phone" /></span><div><strong>Call us</strong><a href={`tel:${s.phone.replace(/\s/g, '')}`}>{s.phone}</a></div></div>}
      {s.email && <div className="contact-card"><span className="stat-icon tone-blue"><Icon name="mail" /></span><div><strong>Email</strong><a href={`mailto:${s.email}`}>{s.email}</a></div></div>}
      {s.address && <div className="contact-card"><span className="stat-icon tone-brown"><Icon name="pin" /></span><div><strong>Visit</strong><span>{s.address}</span></div></div>}
      {s.hours && <div className="contact-card"><span className="stat-icon tone-amber"><Icon name="clock" /></span><div><strong>Class hours</strong><span>{s.hours}</span></div></div>}
      {s.whatsapp && <a className="btn" href={`https://wa.me/${s.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"><Icon name="message" />Chat on WhatsApp</a>}
    </div>
  );
}

export function Contact() {
  usePageTitle('Contact');
  const { settings: s } = useSite();
  return (
    <>
      <PageHero title="Contact us" sub="Questions about classes, fees or tournaments? We are happy to help." crumb="Contact" />
      <section className="section">
        <div className="container grid grid-2" style={{ gap: 40 }}>
          <ContactCards />
          <div className="card card-body"><h3 className="mb">Send us a message</h3><EnquiryForm type="contact" /></div>
        </div>
        {s.mapUrl && /^https:\/\/(www\.)?google\.com\/maps\/embed/.test(s.mapUrl) && (
          <div className="container mt"><iframe title="Map" src={s.mapUrl} style={{ width: '100%', height: 360, border: 0, borderRadius: 18 }} loading="lazy" /></div>
        )}
      </section>
      <Faqs />
    </>
  );
}

export function Enroll() {
  usePageTitle('Enroll');
  const { settings: s } = useSite();
  const programs = useApi(pub.programs);
  const [params] = useSearchParams();
  const open = s.admissionsOpen !== 'false';
  return (
    <>
      <PageHero title="Admissions" sub="Book a free trial class and level assessment. We will call you to confirm a time." crumb="Enroll" />
      <section className="section">
        <div className="container grid grid-2" style={{ gap: 40 }}>
          <div className="card card-body">
            {open ? (
              programs.data
                ? <EnquiryForm type="admission" programs={programs.data.map(p => p.title)} defaultProgram={params.get('program') ?? ''} />
                : <Spinner />
            ) : <Empty icon="calendar" title="Admissions are currently closed">Leave us a message on the contact page and we will let you know when new batches open.</Empty>}
          </div>
          <div>
            <h3 className="mb">How it works</h3>
            <ol style={{ paddingLeft: 20, color: 'var(--text2)', lineHeight: 1.9, marginTop: 0 }}>
              <li>Send the form – it takes one minute.</li>
              <li>We call you to schedule a free trial class.</li>
              <li>The coach assesses the student’s level.</li>
              <li>We recommend the right batch and you join!</li>
            </ol>
            <div className="mt"><ContactCards /></div>
          </div>
        </div>
      </section>
    </>
  );
}

export function NotFound() {
  usePageTitle('Page not found');
  return (
    <div className="not-found">
      <div>
        <h1>404</h1>
        <p className="muted" style={{ fontSize: 18 }}>This square is empty – the page you are looking for does not exist.</p>
        <Link to="/" className="btn btn-primary">Back to home</Link>
      </div>
    </div>
  );
}
