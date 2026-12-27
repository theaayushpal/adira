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

  /** Opens a temporary account with made-up data. */
  const startDemo = useCallback(async () => {
    setSessionNotice('');
    const response = await api.post('/auth/demo');
    setUser(response.data.user);
    setStatus('authenticated');
    setSessionError('');
    refreshCsrfToken().catch(() => {});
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

  /** Runs a signed-in request. If the session has ended, protected routes send the user to sign in. */
  const withSession = useCallback(async (request) => {
    try {
      return await request();
    } catch (error) {
      if (error.status === 401) {
        setUser(null);
        setStatus('unauthenticated');
        setSessionNotice('Your session has ended. Please sign in again.');
      }
      throw error;
    }
  }, []);

  /** Deletes the account and its data for good. A wrong password is refused by the server. */
  const deleteAccount = useCallback(async (answer) => {
    await withSession(() => api.post('/users/me/delete', answer));
    clearCsrfToken();
    setUser(null);
    setStatus('unauthenticated');
    setSessionError('');
    setSessionNotice('Your account and everything in it has been deleted.');
  }, [withSession]);

  /** Reads the account again after something else, such as a logged period, changed it. */
  const refreshUser = useCallback(async () => {
    const response = await withSession(() => api.get('/auth/me'));
    setUser(response.data.user);
  }, [withSession]);

  const completeOnboarding = useCallback(async (answers) => {
    await withSession(() => api.post('/users/me/onboarding', answers));
    const { ageConfirmed, ...cycleDetails } = answers;
    setUser((current) => current && {
      ...current,
      profile: { ...current.profile, ...cycleDetails, onboardingDone: true },
    });
  }, [withSession]);

  const updateProfile = useCallback(async (changes) => {
    const response = await withSession(() => api.patch('/users/me', changes));
    setUser(response.data.user);
  }, [withSession]);

  const updatePreferences = useCallback(async (changes) => {
    const response = await withSession(() => api.patch('/users/me/preferences', changes));
    setUser((current) => current && { ...current, preferences: response.data.preferences });
  }, [withSession]);

  const value = {
    user, status, sessionError, sessionNotice, restoreSession, signIn, signUp, startDemo, signOut, deleteAccount,
    withSession, refreshUser, completeOnboarding, updateProfile, updatePreferences,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

