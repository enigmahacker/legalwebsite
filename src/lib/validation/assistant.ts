import { z } from "zod";

export const assistantRequestSchema = z.object({
  conversationId: z.string().cuid().optional(),
  message: z.string().trim().min(3, "Ask a more specific question.").max(4000, "Message is too long."),
  jurisdiction: z.string().trim().max(80).optional(),
  practiceArea: z.string().trim().max(120).optional()
});

export const knowledgeCreateSchema = z.object({
  title: z.string().trim().min(3).max(180),
  source: z.string().trim().min(3).max(240),
  jurisdiction: z.string().trim().min(2).max(80),
  practiceArea: z.string().trim().min(2).max(120),
  confidentiality: z.enum(["PUBLIC", "INTERNAL", "PRIVILEGED"]).default("INTERNAL"),
  content: z.string().trim().min(80).max(100_000)
});

export type AssistantRequestInput = z.infer<typeof assistantRequestSchema>;
