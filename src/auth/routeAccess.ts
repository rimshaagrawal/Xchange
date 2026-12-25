export const authRoutes = {
  '/login': 'login', '/signup': 'signup', '/verify-email': 'verify',
  '/forgot-password': 'forgot', '/reset-password': 'reset'
} as const;

export function getRouteAccess(path: string, auth: {
  ready: boolean; verified: boolean; recovery: boolean; demo?: boolean; role?: unknown;
}) {
  const mode = Object.prototype.hasOwnProperty.call(authRoutes, path)
    ? authRoutes[path as keyof typeof authRoutes] : undefined;
  const publicPage = Boolean(mode) || ['/', '/explore', '/how-it-works'].includes(path);
  if (!auth.ready) return { action: 'loading', mode, publicPage } as const;
  if (auth.recovery && path !== '/reset-password') return { action: 'reset', mode, publicPage } as const;
  if (!publicPage && !auth.verified && !auth.demo) return { action: 'login', mode, publicPage } as const;
  if (path === '/admin' && (!auth.verified || auth.role !== 'admin')) return { action: 'denied', mode, publicPage } as const;
  return { action: 'allow', mode, publicPage } as const;
}
