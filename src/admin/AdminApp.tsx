import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import * as api from '../lib/api';
import { useAuth } from '../lib/auth';
import { useApi } from '../lib/useApi';
import { BrandMark, useSite } from '../lib/site';
import { Avatar, Field, Icon, IconName, Spinner, useConfirm } from '../lib/ui';
import type { Role } from '../lib/types';
import { AdminDashboard, StaffDashboard, StudentDashboard } from './Dashboard';
import { StudentDetail, StudentsPage } from './Students';
import { StaffDetail, StaffPage } from './Staff';
import AttendancePage from './Attendance';
import BatchesPage from './Batches';
import PerformancePage from './Performance';
import { MatchDetail, MatchesPage } from './Matches';
import ReportsPage from './Reports';
import EnquiriesPage from './Enquiries';
import { ContentPage } from './Website';
import { SettingsPage } from './SiteSettings';
import { AccountsPage, ActivityPage, ProfilePage } from './Accounts';
import { MyAttendance, MyPerformance, MyReport } from './StudentPortal';

type NavItem = { to: string; label: string; icon: IconName; roles: Role[]; count?: 'enquiries' };
const NAV: { title: string; items: NavItem[] }[] = [
  { title: 'Overview', items: [
    { to: '/admin', label: 'Dashboard', icon: 'home', roles: ['admin', 'staff', 'student'] },
  ] },
  { title: 'Academy', items: [
    { to: '/admin/students', label: 'Students', icon: 'users', roles: ['admin', 'staff'] },
    { to: '/admin/staff', label: 'Staff', icon: 'user', roles: ['admin'] },
    { to: '/admin/batches', label: 'Batches', icon: 'target', roles: ['admin'] },
    { to: '/admin/attendance', label: 'Attendance', icon: 'calendar', roles: ['admin', 'staff'] },
    { to: '/admin/performance', label: 'Performance', icon: 'activity', roles: ['admin', 'staff'] },
    { to: '/admin/matches', label: 'Matches', icon: 'trophy', roles: ['admin', 'staff', 'student'] },
    { to: '/admin/reports', label: 'Reports', icon: 'chart', roles: ['admin', 'staff'] },
    { to: '/admin/my/attendance', label: 'My attendance', icon: 'calendar', roles: ['student'] },
    { to: '/admin/my/performance', label: 'My performance', icon: 'activity', roles: ['student'] },
    { to: '/admin/my/report', label: 'Monthly report', icon: 'file', roles: ['student'] },
  ] },
  { title: 'Website', items: [
    { to: '/admin/enquiries', label: 'Enquiries', icon: 'inbox', roles: ['admin'], count: 'enquiries' },
    { to: '/admin/website/programs', label: 'Programs', icon: 'book', roles: ['admin'] },
    { to: '/admin/website/posts', label: 'News & posts', icon: 'file', roles: ['admin'] },
    { to: '/admin/website/gallery', label: 'Gallery', icon: 'image', roles: ['admin'] },
    { to: '/admin/website/testimonials', label: 'Testimonials', icon: 'star', roles: ['admin'] },
    { to: '/admin/website/faqs', label: 'FAQs', icon: 'help', roles: ['admin'] },
    { to: '/admin/website/settings', label: 'Site settings', icon: 'globe', roles: ['admin'] },
  ] },
  { title: 'System', items: [
    { to: '/admin/accounts', label: 'Logins & passwords', icon: 'key', roles: ['admin'] },
    { to: '/admin/activity', label: 'Activity log', icon: 'activity', roles: ['admin'] },
    { to: '/admin/profile', label: 'My account', icon: 'settings', roles: ['admin', 'staff', 'student'] },
  ] },
];

const TITLES: [RegExp, string][] = [
  [/^\/admin\/?$/, 'Dashboard'], [/students/, 'Students'], [/staff/, 'Staff'], [/attendance/, 'Attendance'],
  [/performance/, 'Performance'], [/matches/, 'Matches'], [/report/, 'Reports'], [/enquiries/, 'Enquiries'],
  [/website\/settings/, 'Site settings'], [/website/, 'Website content'], [/accounts/, 'Logins & passwords'],
  [/activity/, 'Activity log'], [/profile/, 'My account'],
];

export default function AdminApp() {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Spinner label="Loading…" />;
  if (!user) return loc.pathname === '/admin/login' ? <Login /> : <Navigate to="/admin/login" replace state={{ from: loc.pathname }} />;
  if (loc.pathname === '/admin/login') return <Navigate to="/admin" replace />;
  return <Shell role={user.role} />;
}

function Guard({ roles, role, children }: { roles: Role[]; role: Role; children: ReactNode }) {
  return roles.includes(role) ? <>{children}</> : <Navigate to="/admin" replace />;
}

function Shell({ role }: { role: Role }) {
  const { user, signOut } = useAuth();
  const { settings: brand } = useSite();
  const confirm = useConfirm();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const counts = useApi(async () => (role === 'admin' ? { enquiries: (await api.cms.enquiries('New')).length } : { enquiries: 0 }), [role, loc.pathname]);
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  const title = TITLES.find(([re]) => re.test(loc.pathname))?.[1] ?? 'Admin';
  useEffect(() => { document.title = `${title} · ${brand.academyName}`; }, [title, brand.academyName]);

  const logout = async () => { if (await confirm({ title: 'Sign out?', message: 'You will need to sign in again to use the panel.', confirm: 'Sign out' })) signOut(); };
  const A = (roles: Role[], el: ReactNode) => <Guard roles={roles} role={role}>{el}</Guard>;
  const AS: Role[] = ['admin', 'staff'];

  return (
    <div className="admin">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <Link to="/admin" className="brand">
          <BrandMark logo={brand.logo} />
          <div><strong>{brand.academyName}</strong><span>{role === 'student' ? 'Student portal' : role === 'staff' ? 'Coach panel' : 'Admin panel'}</span></div>
        </Link>
        <nav aria-label="Admin">
          {NAV.map(g => {
            const items = g.items.filter(i => i.roles.includes(role));
            if (!items.length) return null;
            return (
              <div key={g.title} className="nav-group">
                <div className="nav-group-title">{g.title}</div>
                {items.map(i => (
                  <NavLink key={i.to} to={i.to} end={i.to === '/admin'} className="nav-link">
                    <Icon name={i.icon} />{i.label}
                    {i.count && !!counts.data?.[i.count] && <span className="count">{counts.data[i.count]}</span>}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <a href="/" target="_blank" rel="noreferrer" className="nav-link"><Icon name="external" />View website</a>
          <button className="nav-link" style={{ width: '100%', border: 0, background: 'none', cursor: 'pointer' }} onClick={logout}><Icon name="logout" />Sign out</button>
        </div>
      </aside>
      <div className={`sidebar-scrim ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" size={22} /></button>
          <h1>{title}</h1>
          <Link to="/admin/profile" className="user-chip" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div style={{ textAlign: 'right' }}><strong>{user!.name}</strong><span>{role}</span></div>
            <Avatar name={user!.name} size={38} />
          </Link>
        </header>
        <div className="content">
          <Routes>
            <Route index element={role === 'admin' ? <AdminDashboard /> : role === 'staff' ? <StaffDashboard /> : <StudentDashboard />} />
            <Route path="students" element={A(AS, <StudentsPage />)} />
            <Route path="students/:id" element={A(AS, <StudentDetail />)} />
            <Route path="staff" element={A(['admin'], <StaffPage />)} />
            <Route path="staff/:id" element={A(AS, <StaffDetail />)} />
            <Route path="batches" element={A(['admin'], <BatchesPage />)} />
            <Route path="attendance" element={A(AS, <AttendancePage />)} />
            <Route path="performance" element={A(AS, <PerformancePage />)} />
            <Route path="matches" element={<MatchesPage />} />
            <Route path="matches/:id" element={<MatchDetail />} />
            <Route path="reports" element={A(AS, <ReportsPage />)} />
            <Route path="my/attendance" element={A(['student'], <MyAttendance />)} />
            <Route path="my/performance" element={A(['student'], <MyPerformance />)} />
            <Route path="my/report" element={A(['student'], <MyReport />)} />
            <Route path="enquiries" element={A(['admin'], <EnquiriesPage />)} />
            <Route path="website/settings" element={A(['admin'], <SettingsPage />)} />
            <Route path="website/:resource" element={A(['admin'], <ContentPage />)} />
            <Route path="accounts" element={A(['admin'], <AccountsPage />)} />
            <Route path="activity" element={A(['admin'], <ActivityPage />)} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}

function Login() {
  const { signIn } = useAuth();
  const { settings: brand } = useSite();
  const nav = useNavigate();
  const loc = useLocation();
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { document.title = `Sign in · ${brand.academyName}`; }, [brand.academyName]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      await signIn(u.trim(), p);
      nav((loc.state as { from?: string } | null)?.from ?? '/admin', { replace: true });
    } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  };
  const demo = (a: string, b: string) => { setU(a); setP(b); };

  return (
    <div className="login-page">
      <div className="login-art">
        <Link to="/" className="brand" style={{ padding: 0 }}><BrandMark logo={brand.logo} /><div><strong>{brand.academyName}</strong><span>Management</span></div></Link>
        <div>
          <h1>Run your academy like a grandmaster.</h1>
          <p>Students, coaches, attendance, assessments, tournaments, reports and your public website – all in one place.</p>
        </div>
        <p className="small">One login for admins, coaches and students.</p>
        <div className="board-bg" aria-hidden="true">{Array.from({ length: 64 }, (_, i) => <span key={i} />)}</div>
      </div>
      <div className="login-form">
        <form onSubmit={submit}>
          <div>
            <h2>Welcome back</h2>
            <p className="muted" style={{ fontSize: 15 }}>Sign in with the username and password from your academy.</p>
          </div>
          <Field label="Username"><input value={u} onChange={e => setU(e.target.value)} autoComplete="username" autoFocus required /></Field>
          <Field label="Password"><input type="password" value={p} onChange={e => setP(e.target.value)} autoComplete="current-password" required /></Field>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="btn btn-primary btn-lg" disabled={busy || !u || !p}>{busy ? 'Signing in…' : 'Sign in'}</button>
          {import.meta.env.DEV && (
            <div className="demo-logins">
              Demo accounts (dev only):
              <button type="button" onClick={() => demo('admin', 'admin123')}>admin</button>·
              <button type="button" onClick={() => demo('vikram', 'staff123')}>coach</button>·
              <button type="button" onClick={() => demo('arjun', 'student123')}>student</button>
            </div>
          )}
          <Link to="/" className="muted center">← Back to website</Link>
        </form>
      </div>
    </div>
  );
}
