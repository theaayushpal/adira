import { lazy, Suspense } from 'react';
import { Outlet } from 'react-router';
import SiteFooter from '../components/SiteFooter.jsx';
import SiteHeader from '../components/SiteHeader.jsx';

const AmbientCanvas = lazy(() => import('../components/AmbientCanvas.jsx'));

export default function AppLayout() {
  return (
    <>
      <Suspense fallback={null}><AmbientCanvas /></Suspense>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="page">
        <SiteHeader />
        <main id="main-content"><Suspense fallback={null}><Outlet /></Suspense></main>
        <SiteFooter />
      </div>
    </>
  );
}
