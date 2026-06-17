import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/auth/session";
import { writeAuditLog } from "@/lib/audit";
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME, validateCsrfToken } from "@/lib/security/csrf";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { getRequestIpFromHeaders, getUserAgentFromHeaders, isSameOrigin } from "@/lib/security/request";
import { allowedUploadMimeTypes, maxUploadBytes } from "@/lib/validation/upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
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

  const rateLimit = await enforceRateLimit({
    subject: user.id,
    action: "file.upload",
    limit: 12,
    windowMs: 60 * 60 * 1000
  });

  if (!rateLimit.allowed) {
    return NextResponse.json({ error: "Upload rate limit exceeded." }, { status: 429 });
  }

  const formData = await request.formData();
  const candidate = formData.get("file");

  if (!(candidate instanceof File)) {
    return NextResponse.json({ error: "No file was provided." }, { status: 400 });
  }

  if (candidate.size <= 0 || candidate.size > maxUploadBytes) {
    return NextResponse.json({ error: "File must be between 1 byte and 10 MB." }, { status: 400 });
  }

  if (!allowedUploadMimeTypes.includes(candidate.type as (typeof allowedUploadMimeTypes)[number])) {
    return NextResponse.json({ error: "Only PDF, DOCX, JPG, and PNG files are accepted." }, { status: 400 });
  }

  const originalName = sanitizeFilename(candidate.name);
  const extension = path.extname(originalName).toLowerCase();

  if (!extensionMatchesMime(extension, candidate.type)) {
    return NextResponse.json({ error: "File extension does not match its declared type." }, { status: 400 });
  }

  const bytes = Buffer.from(await candidate.arrayBuffer());

  if (!hasValidMagicBytes(bytes, candidate.type)) {
    return NextResponse.json({ error: "The file signature does not match an accepted format." }, { status: 400 });
  }

  const uploadRoot = path.resolve(process.env.UPLOAD_ROOT || path.join(process.cwd(), "storage", "uploads"));
  const userDirectory = path.join(uploadRoot, user.id);
  await mkdir(userDirectory, { recursive: true, mode: 0o700 });

  const storedName = `${randomUUID()}${extension}`;
  const storagePath = path.join(userDirectory, storedName);
  await writeFile(storagePath, bytes, { mode: 0o600 });

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const uploadedFile = await prisma.uploadedFile.create({
    data: {
      userId: user.id,
      originalName,
      storedName,
      storagePath,
      mimeType: candidate.type,
      byteSize: candidate.size,
      sha256,
      status: "STORED"
    }
  });

  const ipAddress = getRequestIpFromHeaders(request.headers);
  const userAgent = getUserAgentFromHeaders(request.headers);

  await writeAuditLog({
    userId: user.id,
    actorEmail: user.email ?? undefined,
    action: "file.uploaded",
    entity: "UploadedFile",
    entityId: uploadedFile.id,
    ipAddress,
    userAgent,
    metadata: {
      mimeType: uploadedFile.mimeType,
      byteSize: uploadedFile.byteSize,
      sha256: uploadedFile.sha256
    }
  });

  return NextResponse.json(
    {
      file: {
        id: uploadedFile.id,
        originalName: uploadedFile.originalName,
        mimeType: uploadedFile.mimeType,
        byteSize: uploadedFile.byteSize,
        createdAt: uploadedFile.createdAt
      }
    },
    { status: 201 }
  );
}

function sanitizeFilename(name: string): string {
  const baseName = path.basename(name).replace(/[^a-zA-Z0-9._ -]/g, "_").trim();
  return baseName.length > 0 ? baseName.slice(0, 160) : "upload";
}

function extensionMatchesMime(extension: string, mimeType: string): boolean {
  const expected = new Map<string, string[]>([
    [".pdf", ["application/pdf"]],
    [".docx", ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"]],
    [".jpg", ["image/jpeg"]],
    [".jpeg", ["image/jpeg"]],
    [".png", ["image/png"]]
  ]);

  return expected.get(extension)?.includes(mimeType) ?? false;
}

function hasValidMagicBytes(bytes: Buffer, mimeType: string): boolean {
  if (mimeType === "application/pdf") {
    return bytes.subarray(0, 4).toString("utf8") === "%PDF";
  }

  if (mimeType === "image/png") {
    return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }

  if (mimeType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  }

  return false;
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
