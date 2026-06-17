"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { CSRF_COOKIE_NAME, validateCsrfToken } from "@/lib/security/csrf";
import { hashPassword } from "@/lib/security/password";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { getServerRequestMeta, isSameOrigin } from "@/lib/security/request";
import { signUpSchema } from "@/lib/validation/auth";

export type RegisterState = {
  status: "idle" | "error";
  message: string;
};

export const initialRegisterState: RegisterState = {
  status: "idle",
  message: ""
};

export async function registerClient(_previousState: RegisterState, formData: FormData): Promise<RegisterState> {
  const headersList = await headers();

  if (!isSameOrigin(headersList)) {
    return {
      status: "error",
      message: "The registration request failed security validation."
    };
  }

  const parsed = signUpSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    csrfToken: formData.get("csrfToken")
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message || "Check the registration form and try again."
    };
  }

  const cookieStore = await cookies();
  const csrfSeed = cookieStore.get(CSRF_COOKIE_NAME)?.value;

  if (!validateCsrfToken(parsed.data.csrfToken, csrfSeed)) {
    return {
      status: "error",
      message: "The registration request expired. Refresh the page and try again."
    };
  }

  const meta = await getServerRequestMeta();
  const rateLimit = await enforceRateLimit({
    subject: `${meta.ipAddress}:${parsed.data.email}`,
    action: "auth.register",
    limit: 4,
    windowMs: 60 * 60 * 1000
  });

  if (!rateLimit.allowed) {
    return {
      status: "error",
      message: `Too many registration attempts. Try again in ${rateLimit.retryAfterSeconds} seconds.`
    };
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true }
  });

  if (existingUser) {
    await writeAuditLog({
      actorEmail: parsed.data.email,
      action: "auth.register.duplicate",
      entity: "User",
      entityId: existingUser.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent
    });

    return {
      status: "error",
      message: "An account already exists for this email address."
    };
  }

  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash: await hashPassword(parsed.data.password),
      role: "CLIENT",
      status: "ACTIVE"
    }
  });

  await writeAuditLog({
    userId: user.id,
    actorEmail: user.email,
    action: "auth.register.succeeded",
    entity: "User",
    entityId: user.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent
  });

  redirect("/auth/sign-in?registered=1");
}
