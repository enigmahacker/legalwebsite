import "server-only";

import { getServerSession } from "next-auth";
import { authOptions } from "@/auth/options";

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id || session.user.status !== "ACTIVE") {
    return null;
  }

  return session.user;
}
