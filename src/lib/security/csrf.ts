import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { ResponseCookie } from "next/dist/compiled/@edge-runtime/cookies";

export const CSRF_COOKIE_NAME = "patne_csrf_seed";
export const CSRF_HEADER_NAME = "x-csrf-token";

const TOKEN_PARTS = 2;

export function createCsrfSeed(): string {
  return randomBytes(32).toString("base64url");
}

export function createCsrfToken(seed: string): string {
  const nonce = randomBytes(16).toString("base64url");
  const signature = signCsrfValue(seed, nonce);
  return `${nonce}.${signature}`;
}

export function validateCsrfToken(token: string | null | undefined, seed: string | null | undefined): boolean {
  if (!token || !seed) {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== TOKEN_PARTS) {
    return false;
  }

  const [nonce, signature] = parts;
  if (!nonce || !signature) {
    return false;
  }

  const expected = signCsrfValue(seed, nonce);
  const expectedBuffer = Buffer.from(expected);
  const signatureBuffer = Buffer.from(signature);

  if (expectedBuffer.length !== signatureBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, signatureBuffer);
}

export function csrfCookieOptions(): Partial<ResponseCookie> {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8
  };
}

function signCsrfValue(seed: string, nonce: string): string {
  const secret = process.env.NEXTAUTH_SECRET || process.env.CSRF_SECRET;

  if (!secret) {
    throw new Error("NEXTAUTH_SECRET or CSRF_SECRET must be configured for CSRF protection.");
  }

  return createHmac("sha256", secret).update(`${seed}.${nonce}`).digest("base64url");
}
