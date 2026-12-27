import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from './api.js';

/** Loads a paged list from the API, newest first, one page at a time. */
export default function usePages(path, limit) {
  const { withSession } = useAuth();
  const [state, setState] = useState({ items: null, page: 0, hasMore: false, error: '' });

  const load = useCallback(async (page, signal) => {
    try {
      const { data } = await withSession(() => api.get(`${path}${path.includes('?') ? '&' : '?'}page=${page}&limit=${limit}`, { signal }));
      setState((current) => ({
        items: page === 1 ? data.items : [...current.items, ...data.items],
        page,
        hasMore: data.pagination.hasNextPage,
        error: '',
      }));
    } catch (error) {
      if (error.name !== 'AbortError') setState((current) => ({ ...current, error: error.message }));
    }
  }, [path, limit, withSession]);

  const reload = useCallback((signal) => load(1, signal), [load]);

  useEffect(() => {
    const controller = new AbortController();
    reload(controller.signal);
    return () => controller.abort();
  }, [reload]);

  return { ...state, reload, loadMore: () => load(state.page + 1) };
}
