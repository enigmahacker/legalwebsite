import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/auth/session";
import { prisma } from "@/lib/prisma";
import { LegalAssistantClient, type AssistantConversation } from "@/components/assistant/legal-assistant-client";

export const metadata: Metadata = {
  title: "Patne Legal Assistant",
  description: "Authenticated Gemini 2.5 Pro legal assistant with retained conversation history."
};

export default async function AssistantPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/auth/sign-in?callbackUrl=/assistant");
  }

  const conversations = await prisma.conversation.findMany({
    where: {
      userId: user.id
    },
    orderBy: {
      updatedAt: "desc"
    },
    take: 10,
    include: {
      messages: {
        orderBy: {
          createdAt: "asc"
        },
        take: 30
      }
    }
  });

  const initialConversations: AssistantConversation[] = conversations.map((conversation) => ({
    id: conversation.id,
    title: conversation.title,
    updatedAt: conversation.updatedAt.toISOString(),
    messages: conversation.messages.flatMap((message) => {
      if (message.role !== "USER" && message.role !== "ASSISTANT") {
        return [];
      }

      return [{
        id: message.id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt.toISOString()
      }];
    })
  }));

  return <LegalAssistantClient userName={user.name || "Client"} initialConversations={initialConversations} />;
}
