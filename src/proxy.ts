import { NextResponse, type NextRequest } from "next/server";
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
 * Keeps the Yahoo session complete before a page renders. Server Components
 * can read cookies but not write them, so it's done here:
 * - Refreshes the 1-hour access token when it's about to expire.
 * - Makes sure the session has its own private saved-data key (`userId`).
 *   Sessions from before that fix stored Yahoo's masked "--hidden--" GUID,
 *   which every user shared; that value is dropped and a fresh key is made.
 * The updated session goes to the page being rendered (request cookie) and
 * back to the browser (response cookie).
 */
export async function proxy(request: NextRequest) {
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
  matcher: [
    {
      // Pages only, and only for visitors who have a Yahoo session cookie.
      source: "/((?!api/auth|_next/static|_next/image|favicon.ico).*)",
      has: [{ type: "cookie", key: "fsh_yahoo" }],
    },
  ],
};
