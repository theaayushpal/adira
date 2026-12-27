import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { CycleProvider } from './context/CycleContext.jsx';
import App from './App.jsx';
import { CrashMessage } from './components/ErrorBoundary.jsx';
import './styles/index.css';

const site = (
  <AuthProvider>
    <CycleProvider>
      <App />
    </CycleProvider>
  </AuthProvider>
);

// One route holds the whole site: the pages are in AppRoutes, and this kind of router can ask before leaving a page
const router = createBrowserRouter([
  { path: '*', element: site, errorElement: <div className="page page-app"><main><CrashMessage /></main></div> },
]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
