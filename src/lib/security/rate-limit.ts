import "server-only";

import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

type RateLimitOptions = {
  subject: string;
  action: string;
  limit: number;
  windowMs: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export async function enforceRateLimit(options: RateLimitOptions): Promise<RateLimitResult> {
  const now = Date.now();
  const windowStartMs = Math.floor(now / options.windowMs) * options.windowMs;
  const windowStart = new Date(windowStartMs);
  const expiresAt = new Date(windowStartMs + options.windowMs);
  const key = createHash("sha256")
    .update(`${options.action}:${options.subject}:${windowStart.toISOString()}`)
    .digest("hex");

  const bucket = await prisma.$transaction(async (tx) => {
    const existing = await tx.rateLimitBucket.findUnique({ where: { key } });

    if (!existing) {
      return tx.rateLimitBucket.create({
        data: {
          key,
          subject: options.subject,
          action: options.action,
          windowStart,
          expiresAt,
          count: 1
        }
      });
    }

    return tx.rateLimitBucket.update({
      where: { key },
      data: {
        count: {
          increment: 1
        }
      }
    });
  });

  const allowed = bucket.count <= options.limit;
  const retryAfterSeconds = Math.max(1, Math.ceil((expiresAt.getTime() - now) / 1000));

  if (Math.random() < 0.02) {
    await prisma.rateLimitBucket.deleteMany({
      where: {
        expiresAt: {
          lt: new Date(now - options.windowMs)
        }
      }
    });
  }

  return {
    allowed,
    remaining: Math.max(0, options.limit - bucket.count),
    retryAfterSeconds: allowed ? 0 : retryAfterSeconds
  };
}
