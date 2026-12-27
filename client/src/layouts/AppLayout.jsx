import { lazy, Suspense, useEffect } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router';
import ErrorBoundary from '../components/ErrorBoundary.jsx';
import { PageBackdrop } from '../components/Illustrations.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import Sidebar from '../components/Sidebar.jsx';
import SiteHeader from '../components/SiteHeader.jsx';
import UnsavedGuard from '../components/UnsavedGuard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { isAuthPath } from '../lib/authPaths.js';
import { pageTitle } from '../lib/pageTitles.js';

const AmbientCanvas = lazy(() => import('../components/AmbientCanvas.jsx'));

export default function AppLayout() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const focused = isAuthPath(pathname);
  const home = pathname === '/';
  const { user } = useAuth();
  const member = !home && !focused && Boolean(user?.profile?.onboardingDone);

  useEffect(() => { document.title = pageTitle(pathname); }, [pathname]);

  // A new page starts at the top; the back button keeps its place
  useEffect(() => {
    if (navigationType !== 'POP' && !hash) window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      {home ? <Suspense fallback={null}><AmbientCanvas /></Suspense> : <PageBackdrop />}
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className={home ? 'page' : `page page-app${member ? ' page-member' : ''}`}>
        <SiteHeader />
        {member && <Sidebar />}
        <main id="main-content">
          <ErrorBoundary resetKey={pathname}><Suspense fallback={null}><Outlet /></Suspense></ErrorBoundary>
        </main>
        {!focused && <SiteFooter />}
      </div>
      <UnsavedGuard />
    </>
  );
}
