const authPaths = ['/login', '/register', '/forgot-password'];

/** Pages that use the focused sign-in layout: no particle background or footer. */
export const isAuthPath = (pathname) => authPaths.includes(pathname.replace(/\/+$/, ''));

/** Where to go after sign-in: the full address of the page that asked for it, with its search. */
export const returnPath = (state) => {
  const { pathname = '', search = '', hash = '' } = state?.from ?? {};
  return pathname.startsWith('/') ? pathname + search + hash : '/dashboard';
};
