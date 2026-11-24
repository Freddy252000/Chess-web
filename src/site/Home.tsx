import { Link } from 'react-router-dom';
import { pub } from '../lib/api';
import { useApi } from '../lib/useApi';
import { Icon, IconName } from '../lib/ui';
import { useSite, usePageTitle } from './SiteLayout';
import { CoachCard, EventCard, PostCard, ProgramCard, QuoteCard } from './parts';

// starting position, white at the bottom
const BACK = ['♜', '♞', '♝', '♛', '♚', '♝', '♞', '♜'];
const BOARD = Array.from({ length: 64 }, (_, i) => {
  const r = Math.floor(i / 8), c = i % 8;
  const piece = r === 0 || r === 7 ? BACK[c] : r === 1 || r === 6 ? '♟' : '';
  return { dark: (r + c) % 2 === 1, piece, white: r >= 6 };
});

const FEATURES: [IconName, string, string, string][] = [
  ['target', 'Level-based batches', 'Every student is assessed and placed in a batch that matches their strength.', 'green'],
  ['chart', 'Monthly progress reports', 'Scores for tactics, openings, endgames and more – visible to parents online.', 'blue'],
  ['trophy', 'Real tournament practice', 'Academy events plus school, inter-school and rated tournaments.', 'amber'],
  ['users', 'Experienced coaches', 'Patient, certified coaches who know how to teach children and adults.', 'brown'],
];

export default function Home() {
  usePageTitle();
  const { settings: s, stats } = useSite();
  const programs = useApi(pub.programs);
  const coaches = useApi(pub.coaches);
  const events = useApi(pub.events);
  const quotes = useApi(pub.testimonials);
  const posts = useApi(() => pub.posts(3));
  const years = s.foundedYear ? Math.max(1, new Date().getFullYear() - Number(s.foundedYear)) : 0;
  const showEvents = [...(events.data?.upcoming ?? []), ...(events.data?.past ?? [])].slice(0, 3);

  return (
    <>
      <section className="hero">
        <div className="container">
          <div>
            <span className="eyebrow">{s.tagline}</span>
            <h1>{s.heroTitle}</h1>
            <p className="lead">{s.heroSubtitle}</p>
            <div className="row gap">
              <Link to="/enroll" className="btn btn-accent btn-lg">Book a free trial</Link>
              <Link to="/programs" className="btn btn-outline-light btn-lg">View programs</Link>
            </div>
            <div className="hero-stats">
              <div><strong>{stats.students}+</strong><span>Active students</span></div>
              <div><strong>{stats.coaches}</strong><span>Expert coaches</span></div>
              <div><strong>{stats.podiums}</strong><span>Podium finishes</span></div>
              {years > 0 && <div><strong>{years}+</strong><span>Years teaching</span></div>}
            </div>
          </div>
          <div className="hero-board" aria-hidden="true">
            {BOARD.map((b, i) => <span key={i} className={`${b.dark ? 'dark' : ''} ${b.white ? 'w' : ''}`}>{b.piece}</span>)}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head"><span className="eyebrow">Why us</span><h2>More than moving pieces</h2><p>{s.mission}</p></div>
          <div className="grid grid-4">
            {FEATURES.map(([icon, t, d, tone]) => (
              <div className="feature" key={t}><span className={`stat-icon tone-${tone}`}><Icon name={icon} size={22} /></span><h3>{t}</h3><p>{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      {!!programs.data?.length && (
        <section className="section alt">
          <div className="container">
            <div className="section-head"><span className="eyebrow">Programs</span><h2>A path for every player</h2><p>From a child’s first lesson to serious tournament preparation.</p></div>
            <div className="grid grid-3">{programs.data.slice(0, 3).map(p => <ProgramCard key={p.id} p={p} />)}</div>
            <div className="center mt"><Link to="/programs" className="btn">See all {programs.data.length} programs →</Link></div>
          </div>
        </section>
      )}

      {!!showEvents.length && (
        <section className="section">
          <div className="container">
            <div className="section-head"><span className="eyebrow">Tournaments</span><h2>Our students compete</h2></div>
            <div className="grid" style={{ maxWidth: 900, margin: '0 auto' }}>{showEvents.map(e => <EventCard key={e.id} e={e} />)}</div>
            <div className="center mt"><Link to="/tournaments" className="btn">All tournaments →</Link></div>
          </div>
        </section>
      )}

      {!!coaches.data?.length && (
        <section className="section alt">
          <div className="container">
            <div className="section-head"><span className="eyebrow">Our team</span><h2>Meet the coaches</h2></div>
            <div className="grid grid-3">{coaches.data.slice(0, 3).map(c => <CoachCard key={c.id} c={c} />)}</div>
          </div>
        </section>
      )}

      {!!quotes.data?.length && (
        <section className="section">
          <div className="container">
            <div className="section-head"><span className="eyebrow">Testimonials</span><h2>What families say</h2></div>
            <div className="grid grid-3">{quotes.data.slice(0, 3).map(t => <QuoteCard key={t.id} t={t} />)}</div>
          </div>
        </section>
      )}

      {!!posts.data?.length && (
        <section className="section alt">
          <div className="container">
            <div className="section-head"><span className="eyebrow">News</span><h2>Latest from the academy</h2></div>
            <div className="grid grid-3">{posts.data.map(p => <PostCard key={p.id} p={p} />)}</div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="cta">
            <div><h2>Ready for the first move?</h2><p style={{ margin: '8px 0 0' }}>Book a free trial class and level assessment today.</p></div>
            <div className="row gap">
              <Link to="/enroll" className="btn btn-accent btn-lg">Enroll now</Link>
              {s.phone && <a href={`tel:${s.phone.replace(/\s/g, '')}`} className="btn btn-outline-light btn-lg"><Icon name="phone" />{s.phone}</a>}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
