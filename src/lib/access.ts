/**
 * Invite-only access. Each person you let in gets their own code, listed in
 * the ACCESS_CODES env var as `name:code` pairs separated by commas:
 *
 *   ACCESS_CODES="mike:Xk2...,sam:9Qa..."
 *
 * Entering a code stores an encrypted cookie (`fsh_access`). The proxy checks
 * that cookie against ACCESS_CODES on every request, so deleting someone's
 * pair and redeploying locks them out right away.
 *
 * If ACCESS_CODES is empty, the gate is off in `next dev` and closed for
 * everyone everywhere else, so a missing env var never makes the site public.
 */
import { seal, unseal } from "./yahoo/crypto";

export const ACCESS_COOKIE = "fsh_access";

/** Shorter codes are ignored, so a weak code can't be guessed. */
const MIN_CODE_LENGTH = 16;

type Grant = { name: string; code: string };

export const accessCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};

/** The valid codes, keyed by code. */
function codes(): Map<string, string> {
  const map = new Map<string, string>();
  for (const entry of (process.env.ACCESS_CODES ?? "").split(",")) {
    const i = entry.indexOf(":");
    if (i < 1) continue;
    const name = entry.slice(0, i).trim();
    const code = entry.slice(i + 1).trim();
    if (name && code.length >= MIN_CODE_LENGTH) map.set(code, name);
  }
  return map;
}

/** True when no codes are set and this is `next dev`. */
export function accessGateDisabled(): boolean {
  return process.env.NODE_ENV === "development" && codes().size === 0;
}

/** Takes the time it takes regardless of where the strings differ. */
function sameString(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

/** Who a code belongs to, or undefined if it isn't on the list. */
export function nameForCode(code: string): string | undefined {
  let match: string | undefined;
  for (const [valid, name] of codes()) {
    if (sameString(code, valid)) match = name;
  }
  return match;
}

export function sealAccess(grant: Grant): Promise<string> {
  return seal(grant);
}

/** True if the cookie holds a code that is still on the list. */
export async function hasAccess(cookieValue: string | undefined): Promise<boolean> {
  if (!cookieValue) return false;
  const grant = await unseal<Grant>(cookieValue);
  return typeof grant?.code === "string" && nameForCode(grant.code) !== undefined;
}

/** A same-site path to return to after entering a code; anything else becomes "/". */
export function safeNext(value: unknown): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")
    ? value
    : "/";
}
