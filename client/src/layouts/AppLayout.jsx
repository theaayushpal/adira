import { lazy, Suspense } from 'react';
import { Outlet, useLocation } from 'react-router';
import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import { isAuthPath } from '../lib/authPaths.js';

const AmbientCanvas = lazy(() => import('../components/AmbientCanvas.jsx'));

export default function AppLayout() {
  const focused = isAuthPath(useLocation().pathname);
  return (
    <>
      {!focused && <Suspense fallback={null}><AmbientCanvas /></Suspense>}
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className={focused ? 'page page-auth' : 'page'}>
        <SiteHeader />
        <main id="main-content"><Suspense fallback={null}><Outlet /></Suspense></main>
        {!focused && <SiteFooter />}
      </div>
    </>
  );
}
