/**
 * Next 16 proxy (the renamed middleware) — dashboard auth guard.
 *
 * Auth.js v5's `auth` doubles as the proxy entry; unauthenticated requests to
 * protected paths are redirected to the sign-in page. `/onboarding` is
 * protected alongside the dashboard: it renders the signed-in user's connect
 * state, so an anonymous visitor has nothing to see there either.
 */

export { auth as proxy } from "@/lib/auth";

export const config = {
  matcher: ["/dashboard/:path*", "/onboarding"],
};