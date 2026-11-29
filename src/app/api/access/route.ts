import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, accessCookieOptions, nameForCode, safeNext, sealAccess } from "@/lib/access";

/** Checks the code from the /access form. A valid code sets the access cookie. */
export async function POST(request: NextRequest) {
  const form = await request.formData();
  const code = String(form.get("code") ?? "").trim();
  const next = safeNext(form.get("next"));

  const name = code ? nameForCode(code) : undefined;
  if (!name) {
    const back = new URL("/access", request.url);
    back.searchParams.set("error", "1");
    if (next !== "/") back.searchParams.set("next", next);
    return NextResponse.redirect(back, 303);
  }

  const response = NextResponse.redirect(new URL(next, request.url), 303);
  response.cookies.set(ACCESS_COOKIE, await sealAccess({ name, code }), accessCookieOptions);
  return response;
}
