import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/auth/session";
import { writeAuditLog } from "@/lib/audit";
import { streamLegalAnswer } from "@/lib/ai/legal-assistant";
import { retrieveLegalContext } from "@/lib/knowledge/retrieval";
import { estimateTokenCount } from "@/lib/knowledge/chunking";
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME, validateCsrfToken } from "@/lib/security/csrf";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { getRequestIpFromHeaders, getUserAgentFromHeaders, isSameOrigin } from "@/lib/security/request";
import { assistantRequestSchema } from "@/lib/validation/assistant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (!isSameOrigin(request.headers)) {
    return NextResponse.json({ error: "Request origin failed validation." }, { status: 403 });
  }

  const csrfSeed = getCookieValue(request.headers.get("cookie"), CSRF_COOKIE_NAME);
  const csrfToken = request.headers.get(CSRF_HEADER_NAME);

  if (!validateCsrfToken(csrfToken, csrfSeed)) {
    return NextResponse.json({ error: "Security token expired." }, { status: 403 });
  }

  const ipAddress = getRequestIpFromHeaders(request.headers);
  const userAgent = getUserAgentFromHeaders(request.headers);
  const rateLimit = await enforceRateLimit({
    subject: user.id,
    action: "ai.legal_assistant",
    limit: 30,
    windowMs: 10 * 60 * 1000
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "The assistant is receiving too many requests. Try again shortly." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds)
        }
      }
    );
  }

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json({ error: "Gemini is not configured on this deployment." }, { status: 503 });
  }

  let rawBody: unknown;

  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = assistantRequestSchema.safeParse(rawBody);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid assistant request." }, { status: 400 });
  }

  const conversation = parsed.data.conversationId
    ? await prisma.conversation.findFirst({
        where: {
          id: parsed.data.conversationId,
          userId: user.id
        }
      })
    : await prisma.conversation.create({
        data: {
          userId: user.id,
          title: createConversationTitle(parsed.data.message)
        }
      });

  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const history = await prisma.message.findMany({
    where: {
      conversationId: conversation.id
    },
    orderBy: {
      createdAt: "asc"
    },
    take: 20
  });

  const retrievedContext = await retrieveLegalContext({
    query: parsed.data.message,
    jurisdiction: parsed.data.jurisdiction,
    practiceArea: parsed.data.practiceArea,
    limit: 4
  });

  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: "USER",
      content: parsed.data.message,
      tokenEstimate: estimateTokenCount(parsed.data.message)
    }
  });

  await writeAuditLog({
    userId: user.id,
    actorEmail: user.email ?? undefined,
    action: "ai.legal_assistant.requested",
    entity: "Conversation",
    entityId: conversation.id,
    ipAddress,
    userAgent,
    metadata: {
      retrievedContextIds: retrievedContext.map((context) => context.id),
      jurisdiction: parsed.data.jurisdiction ?? null,
      practiceArea: parsed.data.practiceArea ?? null
    }
  });

  const encoder = new TextEncoder();
  const messagesForModel = [
    ...history.map((message) => ({
      role: message.role,
      content: message.content
    })),
    {
      role: "USER" as const,
      content: parsed.data.message
    }
  ];

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let assistantContent = "";

      try {
        for await (const token of streamLegalAnswer({
          messages: messagesForModel,
          retrievedContext,
          jurisdiction: parsed.data.jurisdiction,
          practiceArea: parsed.data.practiceArea
        })) {
          assistantContent += token;
          controller.enqueue(encoder.encode(token));
        }

        if (assistantContent.trim()) {
          await prisma.message.create({
            data: {
              conversationId: conversation.id,
              role: "ASSISTANT",
              content: assistantContent,
              tokenEstimate: estimateTokenCount(assistantContent)
            }
          });

          await prisma.conversation.update({
            where: { id: conversation.id },
            data: { updatedAt: new Date() }
          });
        }

        controller.close();
      } catch (error) {
        await writeAuditLog({
          userId: user.id,
          actorEmail: user.email ?? undefined,
          action: "ai.legal_assistant.failed",
          entity: "Conversation",
          entityId: conversation.id,
          ipAddress,
          userAgent,
          metadata: {
            error: error instanceof Error ? error.message : "Unknown assistant error"
          }
        });

        controller.error(error);
      }
    }
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Conversation-Id": conversation.id
    }
  });
}

function createConversationTitle(message: string): string {
  const normalized = message.replace(/\s+/g, " ").trim();
  return normalized.length > 72 ? `${normalized.slice(0, 69)}...` : normalized;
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
