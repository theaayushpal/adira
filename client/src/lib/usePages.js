import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from './api.js';

/** Loads a paged list from the API, newest first, one page at a time. */
export default function usePages(path, limit) {
  const { withSession } = useAuth();
  const [state, setState] = useState({ items: null, page: 0, hasMore: false, error: '' });
  const [loadingMore, setLoadingMore] = useState(false);
  const latest = useRef(0); // only the newest request may change the list

  const load = useCallback(async (page, signal) => {
    latest.current += 1;
    const request = latest.current;
    setLoadingMore(page > 1);
    try {
      const { data } = await withSession(() => api.get(`${path}${path.includes('?') ? '&' : '?'}page=${page}&limit=${limit}`, { signal }));
      if (request !== latest.current) return;
      setState((current) => ({
        items: page === 1 ? data.items : [...current.items, ...data.items.filter(({ _id }) => !current.items.some((item) => item._id === _id))],
        page,
        hasMore: data.pagination.hasNextPage,
        error: '',
      }));
    } catch (error) {
      if (request === latest.current && error.name !== 'AbortError') setState((current) => ({ ...current, error: error.message }));
    }
    if (request === latest.current) setLoadingMore(false);
  }, [path, limit, withSession]);

  const reload = useCallback((signal) => load(1, signal), [load]);

  useEffect(() => {
    const controller = new AbortController();
    reload(controller.signal);
    return () => controller.abort();
  }, [reload]);

  return { ...state, loadingMore, reload, loadMore: () => load(state.page + 1) };
}
