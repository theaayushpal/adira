import { lazy, Suspense } from 'react';
import { Outlet, useLocation } from 'react-router';
import { PageBackdrop } from '../components/Illustrations.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import { isAuthPath } from '../lib/authPaths.js';

const AmbientCanvas = lazy(() => import('../components/AmbientCanvas.jsx'));

export default function AppLayout() {
  const { pathname } = useLocation();
  const focused = isAuthPath(pathname);
  const home = pathname === '/';
  return (
    <>
      {home ? <Suspense fallback={null}><AmbientCanvas /></Suspense> : <PageBackdrop />}
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className={home ? 'page' : 'page page-app'}>
        <SiteHeader />
        <main id="main-content"><Suspense fallback={null}><Outlet /></Suspense></main>
        {!focused && <SiteFooter />}
      </div>
    </>
  );
}
