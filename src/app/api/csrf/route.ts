import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { CSRF_COOKIE_NAME, createCsrfSeed, createCsrfToken, csrfCookieOptions } from "@/lib/security/csrf";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse<{ token: string }>> {
  const cookieStore = await cookies();
  const existingSeed = cookieStore.get(CSRF_COOKIE_NAME)?.value;
  const seed = existingSeed || createCsrfSeed();
  const token = createCsrfToken(seed);
  const jsonResponse = NextResponse.json({ token });

  jsonResponse.cookies.set(CSRF_COOKIE_NAME, seed, csrfCookieOptions());

  return jsonResponse;
}
