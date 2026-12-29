import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, accessGateDisabled, hasAccess } from "@/lib/access";
import { YahooOAuthError, refreshTokens, yahooConfig } from "@/lib/yahoo/oauth";
import {
  SESSION_COOKIE,
  needsRefresh,
  realGuid,
  sealSession,
  sessionCookieOptions,
  sessionFromTokens,
  unsealSession,
  withUserId,
  type YahooSession,
} from "@/lib/yahoo/session";

/**
 * First, lets in only visitors with a valid invite code (see @/lib/access).
 *
 * Then keeps the Yahoo session complete before a page renders. Server Components
 * can read cookies but not write them, so it's done here:
 * - Refreshes the 1-hour access token when it's about to expire.
 * - Makes sure the session has its own private saved-data key (`userId`).
 *   Sessions from before that fix stored Yahoo's masked "--hidden--" GUID,
 *   which every user shared; that value is dropped and a fresh key is made.
 * The updated session goes to the page being rendered (request cookie) and
 * back to the browser (response cookie).
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const open = OPEN_PATHS.includes(pathname);
  if (!open && !accessGateDisabled() && !(await hasAccess(request.cookies.get(ACCESS_COOKIE)?.value))) {
    return denied(request);
  }
  if (open || pathname.startsWith("/api/auth/")) return NextResponse.next();

  const value = request.cookies.get(SESSION_COOKIE)?.value;
  if (!value) return NextResponse.next();

  const unsealed = await unsealSession(value);
  if (!unsealed) return signedOut(request);
  const session: YahooSession = { ...unsealed, guid: realGuid(unsealed.guid) };
  const keyed = withUserId(session);
  const changed = keyed.userId !== unsealed.userId || keyed.guid !== unsealed.guid;

  if (!needsRefresh(keyed)) return changed ? withSession(request, keyed) : NextResponse.next();

  try {
    const tokens = await refreshTokens(yahooConfig(request.nextUrl.origin), keyed.refreshToken);
    return withSession(request, sessionFromTokens(tokens, keyed));
  } catch (error) {
    // Yahoo rejected the refresh token (revoked, password changed): sign out.
    if (error instanceof YahooOAuthError && error.status >= 400 && error.status < 500) {
      return signedOut(request);
    }
    // Network blip or Yahoo outage: keep the session and try again next request.
    return NextResponse.next();
  }
}

/**
 * The invite-code page, the route that checks codes, and the app icon files
 * (browsers fetch the manifest without cookies). Everything else needs a code.
 */
const OPEN_PATHS = [
  "/access",
  "/api/access",
  "/manifest.webmanifest",
  "/apple-icon.png",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
];

/** No valid invite code: pages go to the code form, API calls get a 401. */
function denied(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return new NextResponse("Invite code required", { status: 401 });
  }
  const url = new URL("/access", request.url);
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (next !== "/") url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

async function withSession(request: NextRequest, session: YahooSession) {
  const sealed = await sealSession(session);
  request.cookies.set(SESSION_COOKIE, sealed);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(SESSION_COOKIE, sealed, sessionCookieOptions);
  return response;
}

function signedOut(request: NextRequest) {
  request.cookies.delete(SESSION_COOKIE);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  return response;
}

export const config = {
  // Every request except build assets, so the invite-code gate covers pages and API routes.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
