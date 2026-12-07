import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { BrandMark, useSite } from '../lib/site';
import { useAuth } from '../lib/auth';
import { Icon } from '../lib/ui';


const NAV = [
  ['/', 'Home'], ['/about', 'About'], ['/programs', 'Programs'], ['/coaches', 'Coaches'],
  ['/tournaments', 'Tournaments'], ['/news', 'News'], ['/gallery', 'Gallery'], ['/contact', 'Contact'],
] as const;

/** set the browser tab title for a public page */
export function usePageTitle(title?: string) {
  const { settings } = useSite();
  useEffect(() => {
    document.title = title ? `${title} · ${settings.academyName}` : `${settings.academyName} – ${settings.tagline ?? 'Chess coaching'}`;
  }, [title, settings.academyName, settings.tagline]);
}

export { useSite };

export function Brand({ name, sub, logo }: { name: string; sub?: string; logo?: string }) {
  return (
    <Link to="/" className="brand site-brand">
      <BrandMark logo={logo} />
      <div><strong>{name}</strong>{sub && <span>{sub}</span>}</div>
    </Link>
  );
}

export default function SiteLayout() {
  const info = useSite();
  const s = info.settings;
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  const admissions = s.admissionsOpen !== 'false';

  return (
    <>
      <div className="site">
        {s.announcement && <div className="announce">{s.announcement} {admissions && <Link to="/enroll">Enroll now →</Link>}</div>}
        <header className="site-header">
          <div className="container">
            <Brand name={s.academyName} logo={s.logo} sub={s.foundedYear ? `Since ${s.foundedYear}` : undefined} />
            <nav className={`site-nav ${open ? 'open' : ''}`} aria-label="Main">
              {NAV.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
              <div className="site-nav-actions">
                <Link to="/admin" className="btn btn-ghost">{user ? 'Dashboard' : 'Login'}</Link>
                {admissions && <Link to="/enroll" className="btn btn-primary">Enroll</Link>}
              </div>
            </nav>
            <div className="site-actions">
              <Link to="/admin" className="btn btn-ghost">{user ? 'Dashboard' : 'Login'}</Link>
              {admissions && <Link to="/enroll" className="btn btn-primary">Enroll</Link>}
            </div>
            <button className="icon-btn site-menu-btn" onClick={() => setOpen(o => !o)} aria-label="Menu" aria-expanded={open}>
              <Icon name={open ? 'x' : 'menu'} size={22} />
            </button>
          </div>
        </header>

        <main><Outlet /></main>

        <footer className="site-footer">
          <div className="container">
            <div className="grid">
              <div>
                <Brand name={s.academyName} logo={s.logo} sub={s.foundedYear ? `Since ${s.foundedYear}` : undefined} />
                <p>{s.footerText}</p>
                <div className="socials">
                  {s.facebook && <a href={s.facebook} target="_blank" rel="noreferrer" aria-label="Facebook">f</a>}
                  {s.instagram && <a href={s.instagram} target="_blank" rel="noreferrer" aria-label="Instagram">◎</a>}
                  {s.youtube && <a href={s.youtube} target="_blank" rel="noreferrer" aria-label="YouTube">▶</a>}
                </div>
              </div>
              <div>
                <h4>Academy</h4>
                <Link to="/about">About us</Link><Link to="/coaches">Coaches</Link><Link to="/tournaments">Tournaments</Link><Link to="/gallery">Gallery</Link>
              </div>
              <div>
                <h4>Learn</h4>
                <Link to="/programs">Programs</Link><Link to="/news">News & tips</Link><Link to="/enroll">Admissions</Link><Link to="/admin">Student / staff login</Link>
              </div>
              <div>
                <h4>Contact</h4>
                {s.address && <span className="row gap-s"><Icon name="pin" size={14} />{s.address}</span>}
                {s.phone && <a href={`tel:${s.phone.replace(/\s/g, '')}`}>{s.phone}</a>}
                {s.email && <a href={`mailto:${s.email}`}>{s.email}</a>}
                {s.hours && <span className="small">{s.hours}</span>}
              </div>
            </div>
            <div className="footer-bottom">
              <span>© {new Date().getFullYear()} {s.academyName}. All rights reserved.</span>
              <span>{s.tagline}</span>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
