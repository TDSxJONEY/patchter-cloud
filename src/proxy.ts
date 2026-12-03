/**
 * Next 16 proxy (the renamed middleware) — dashboard auth guard.
 *
 * Auth.js v5's `auth` doubles as the proxy entry; unauthenticated requests to
 * protected paths are redirected to the sign-in page.
 */

export { auth as proxy } from "@/lib/auth";

export const config = {
  matcher: ["/dashboard/:path*"],
};