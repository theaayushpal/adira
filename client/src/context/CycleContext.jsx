import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from './AuthContext.jsx';

const CycleContext = createContext(null);
const empty = { owner: null, predictions: null, error: '' };

/** The signed-in user's cycle estimate, shared by the dashboard and the header bell. */
export function CycleProvider({ children }) {
  const { user, withSession } = useAuth();
  const [state, setState] = useState(empty);
  const latest = useRef(0);
  const profile = user?.profile?.onboardingDone ? user.profile : null;
  const owner = profile ? user.email : null;

  const reload = useCallback(async () => {
    latest.current += 1;
    const request = latest.current;
    if (!owner) {
      setState(empty);
      return;
    }
    let next;
    try {
      const response = await withSession(() => api.get('/cycles/predictions'));
      next = { owner, predictions: response.data.predictions, error: '' };
    } catch (error) {
      next = { owner, predictions: null, error: error.message };
    }
    if (request === latest.current) setState(next);
  }, [owner, withSession]);

  // A saved profile or a logged period gives a new `profile`, so the estimate follows it.
  useEffect(() => { reload(); }, [reload, profile]);

  // The estimate changes with the date, so refresh it when the user returns to the tab.
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [reload]);

  const { predictions, error } = state.owner === owner ? state : empty;
  return <CycleContext.Provider value={{ predictions, error, reload }}>{children}</CycleContext.Provider>;
}

export const useCycle = () => useContext(CycleContext);
