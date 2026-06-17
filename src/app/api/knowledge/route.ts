import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/auth/session";
import { writeAuditLog } from "@/lib/audit";
import { createKnowledgeChunks } from "@/lib/knowledge/chunking";
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME, validateCsrfToken } from "@/lib/security/csrf";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { getRequestIpFromHeaders, getUserAgentFromHeaders, isSameOrigin } from "@/lib/security/request";
import { knowledgeCreateSchema } from "@/lib/validation/assistant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const user = await getCurrentUser();

  if (!user || !["ADMIN", "ATTORNEY"].includes(user.role)) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  const documents = await prisma.legalKnowledgeDocument.findMany({
    orderBy: { updatedAt: "desc" },
    take: 25,
    include: {
      _count: {
        select: { chunks: true }
      }
    }
  });

  return NextResponse.json({ documents });
}

export async function POST(request: Request): Promise<NextResponse> {
  const user = await getCurrentUser();

  if (!user || !["ADMIN", "ATTORNEY"].includes(user.role)) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  if (!isSameOrigin(request.headers)) {
    return NextResponse.json({ error: "Request origin failed validation." }, { status: 403 });
  }

  const csrfSeed = getCookieValue(request.headers.get("cookie"), CSRF_COOKIE_NAME);
  const csrfToken = request.headers.get(CSRF_HEADER_NAME);

  if (!validateCsrfToken(csrfToken, csrfSeed)) {
    return NextResponse.json({ error: "Security token expired." }, { status: 403 });
  }

  const rateLimit = await enforceRateLimit({
    subject: user.id,
    action: "knowledge.create",
    limit: 30,
    windowMs: 60 * 60 * 1000
  });

  if (!rateLimit.allowed) {
    return NextResponse.json({ error: "Knowledge ingestion rate limit exceeded." }, { status: 429 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = knowledgeCreateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid knowledge document." }, { status: 400 });
  }

  const chunks = createKnowledgeChunks(parsed.data.content);
  const document = await prisma.legalKnowledgeDocument.create({
    data: {
      title: parsed.data.title,
      source: parsed.data.source,
      jurisdiction: parsed.data.jurisdiction,
      practiceArea: parsed.data.practiceArea,
      confidentiality: parsed.data.confidentiality,
      status: "PUBLISHED",
      chunks: {
        createMany: {
          data: chunks.map((chunk, index) => ({
            heading: chunk.heading,
            content: chunk.content,
            tokenEstimate: chunk.tokenEstimate,
            metadata: {
              ordinal: index
            }
          }))
        }
      }
    },
    include: {
      _count: {
        select: { chunks: true }
      }
    }
  });

  const ipAddress = getRequestIpFromHeaders(request.headers);
  const userAgent = getUserAgentFromHeaders(request.headers);

  await writeAuditLog({
    userId: user.id,
    actorEmail: user.email ?? undefined,
    action: "knowledge.created",
    entity: "LegalKnowledgeDocument",
    entityId: document.id,
    ipAddress,
    userAgent,
    metadata: {
      chunks: document._count.chunks,
      jurisdiction: document.jurisdiction,
      practiceArea: document.practiceArea
    }
  });

  return NextResponse.json({ document }, { status: 201 });
}

function getCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }

  for (const cookie of cookieHeader.split(";")) {
    const [rawKey, ...rawValue] = cookie.trim().split("=");
    if (rawKey === name) {
      return decodeURIComponent(rawValue.join("="));
    }
  }

  return undefined;
}
