import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, clearCsrfToken, refreshCsrfToken } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const [sessionError, setSessionError] = useState('');
  const [sessionNotice, setSessionNotice] = useState(''); // why the user is back at sign-in
  const restoreRequest = useRef(null);
  const didRestore = useRef(false);

  const restoreSession = useCallback(() => {
    if (restoreRequest.current) return restoreRequest.current;
    setStatus('loading');
    setSessionError('');
    restoreRequest.current = api.get('/auth/me')
      .then((response) => {
        setUser(response?.data?.user ?? null);
        setStatus('authenticated');
        return Boolean(response?.data?.user);
      })
      .catch((error) => {
        if (error.status === 401) {
          setUser(null);
          setStatus('unauthenticated');
          return false;
        }
        setSessionError(error.message || 'Unable to restore your session.');
        setStatus('error');
        throw error;
      })
      .finally(() => { restoreRequest.current = null; });
    return restoreRequest.current;
  }, []);

  useEffect(() => {
    if (didRestore.current) return;
    didRestore.current = true;
    restoreSession().catch(() => {});
  }, [restoreSession]);

  const signIn = useCallback(async (credentials) => {
    setSessionNotice('');
    const response = await api.post('/auth/login', credentials);
    const nextUser = response?.data?.user ?? null;
    setUser(nextUser);
    setStatus(nextUser ? 'authenticated' : 'unauthenticated');
    setSessionError('');
    refreshCsrfToken().catch(() => {});
    return nextUser;
  }, []);

  const signUp = useCallback(async (account) => {
    setSessionNotice('');
    const response = await api.post('/auth/register', account);
    const nextUser = response?.data?.user ?? null;
    setUser(nextUser);
    setStatus(nextUser ? 'authenticated' : 'unauthenticated');
    setSessionError('');
    refreshCsrfToken().catch(() => {});
    return nextUser;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      if (error.status !== 401) throw error;
    }
    clearCsrfToken();
    setUser(null);
    setStatus('unauthenticated');
    setSessionError('');
    setSessionNotice('You are signed out.');
  }, []);

  const completeOnboarding = useCallback(async (answers) => {
    try {
      await api.post('/users/me/onboarding', answers);
    } catch (error) {
      if (error.status === 401) { // session ended: protected routes send the user to sign in
        setUser(null);
        setStatus('unauthenticated');
        setSessionNotice('Your session has ended. Please sign in again.');
      }
      throw error;
    }
    setUser((current) => current && {
      ...current,
      profile: { ...current.profile, ...answers, onboardingDone: true },
    });
  }, []);

  const value = {
    user, status, sessionError, sessionNotice, restoreSession, signIn, signUp, signOut, completeOnboarding,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

