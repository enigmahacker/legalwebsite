import { headers } from "next/headers";

export type RequestMeta = {
  ipAddress: string;
  userAgent: string;
};

export function getRequestIpFromHeaders(headersList: Headers): string {
  const forwardedFor = headersList.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || "unknown";
  }

  return (
    headersList.get("x-real-ip") ||
    headersList.get("cf-connecting-ip") ||
    headersList.get("true-client-ip") ||
    "unknown"
  );
}

export function getUserAgentFromHeaders(headersList: Headers): string {
  return headersList.get("user-agent") || "unknown";
}

export async function getServerRequestMeta(): Promise<RequestMeta> {
  const headersList = await headers();

  return {
    ipAddress: getRequestIpFromHeaders(headersList),
    userAgent: getUserAgentFromHeaders(headersList)
  };
}

export function isSameOrigin(headersList: Headers): boolean {
  const origin = headersList.get("origin");
  const host = headersList.get("host");

  if (!origin || !host) {
    return true;
  }

  try {
    const originUrl = new URL(origin);
    return originUrl.host === host;
  } catch {
    return false;
  }
}
