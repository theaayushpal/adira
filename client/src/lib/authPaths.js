const authPaths = ['/login', '/register', '/forgot-password'];

/** Pages that use the focused sign-in layout: no particle background or footer. */
export const isAuthPath = (pathname) => authPaths.includes(pathname.replace(/\/+$/, ''));
