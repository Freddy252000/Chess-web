import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Spinner } from './lib/ui';
import SiteLayout from './site/SiteLayout';
import Home from './site/Home';
import { About, Coaches, Contact, Enroll, Gallery, News, NotFound, PostPage, Programs, Tournaments } from './site/Pages';

// the admin panel is a separate chunk – website visitors never download it
const AdminApp = lazy(() => import('./admin/AdminApp'));

export default function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="programs" element={<Programs />} />
        <Route path="coaches" element={<Coaches />} />
        <Route path="tournaments" element={<Tournaments />} />
        <Route path="news" element={<News />} />
        <Route path="news/:slug" element={<PostPage />} />
        <Route path="gallery" element={<Gallery />} />
        <Route path="contact" element={<Contact />} />
        <Route path="enroll" element={<Enroll />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="portal/*" element={<Navigate to="/admin" replace />} />
      <Route path="admin/*" element={<Suspense fallback={<Spinner label="Loading…" />}><AdminApp /></Suspense>} />
    </Routes>
  );
}
