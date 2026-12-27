import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { AuthProvider } from './context/AuthContext.jsx';
import { CycleProvider } from './context/CycleContext.jsx';
import App from './App.jsx';
import './styles/index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <CycleProvider>
          <App />
        </CycleProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
