import "server-only";

import { PrismaAdapter } from "@next-auth/prisma-adapter";
import type { UserRole, UserStatus } from "@prisma/client";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { getRequestIpFromHeaders, getUserAgentFromHeaders } from "@/lib/security/request";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { verifyPassword } from "@/lib/security/password";
import { signInSchema } from "@/lib/validation/auth";

function headersFromRequest(requestHeaders: Record<string, string | string[] | undefined> | undefined): Headers {
  const headersList = new Headers();

  if (!requestHeaders) {
    return headersList;
  }

  for (const [key, value] of Object.entries(requestHeaders)) {
    if (typeof value === "string") {
      headersList.set(key, value);
    } else if (Array.isArray(value)) {
      headersList.set(key, value.join(","));
    }
  }

  return headersList;
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 12
  },
  pages: {
    signIn: "/auth/sign-in"
  },
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    CredentialsProvider({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials, request) {
        const parsed = signInSchema.safeParse(credentials);
        const headersList = headersFromRequest(request.headers);
        const ipAddress = getRequestIpFromHeaders(headersList);
        const userAgent = getUserAgentFromHeaders(headersList);

        if (!parsed.success) {
          await writeAuditLog({
            action: "auth.sign_in.invalid",
            entity: "User",
            ipAddress,
            userAgent
          });
          return null;
        }

        const rateLimit = await enforceRateLimit({
          subject: `${ipAddress}:${parsed.data.email}`,
          action: "auth.sign_in",
          limit: 8,
          windowMs: 15 * 60 * 1000
        });

        if (!rateLimit.allowed) {
          await writeAuditLog({
            actorEmail: parsed.data.email,
            action: "auth.sign_in.rate_limited",
            entity: "User",
            ipAddress,
            userAgent
          });
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email }
        });

        if (!user?.passwordHash || user.status !== "ACTIVE") {
          await writeAuditLog({
            actorEmail: parsed.data.email,
            action: "auth.sign_in.failed",
            entity: "User",
            entityId: user?.id,
            ipAddress,
            userAgent
          });
          return null;
        }

        const passwordValid = await verifyPassword(parsed.data.password, user.passwordHash);

        if (!passwordValid) {
          await writeAuditLog({
            userId: user.id,
            actorEmail: user.email,
            action: "auth.sign_in.failed",
            entity: "User",
            entityId: user.id,
            ipAddress,
            userAgent
          });
          return null;
        }

        await writeAuditLog({
          userId: user.id,
          actorEmail: user.email,
          action: "auth.sign_in.succeeded",
          entity: "User",
          entityId: user.id,
          ipAddress,
          userAgent
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          status: user.status
        };
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role as UserRole;
        token.status = user.status as UserStatus;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id && token.role && token.status) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.status = token.status;
      }

      return session;
    }
  }
};
