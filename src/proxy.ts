import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED_PREFIXES = [
  '/assistant',
  '/tasks',
  '/calendar',
  '/memory',
  '/missions',
  '/automations',
  '/agents',
  '/people',
  '/learning',
  '/developer',
  '/finance',
  '/files',
  '/research',
  '/notifications',
  '/approvals',
  '/settings',
];

/**
 * Redirects unauthenticated page requests to /login before protected client views mount
 * and issue concurrent API calls. Full session-token validation remains enforced server-side.
 */
export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const isProtected =
    pathname === '/' ||
    PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  if (!isProtected) {
    return NextResponse.next();
  }

  const hasSessionCookie = Boolean(request.cookies.get('kenny_session')?.value);
  if (!hasSessionCookie) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/assistant/:path*',
    '/tasks/:path*',
    '/calendar/:path*',
    '/memory/:path*',
    '/missions/:path*',
    '/automations/:path*',
    '/agents/:path*',
    '/people/:path*',
    '/learning/:path*',
    '/developer/:path*',
    '/finance/:path*',
    '/files/:path*',
    '/research/:path*',
    '/notifications/:path*',
    '/approvals/:path*',
    '/settings/:path*',
  ],
};
