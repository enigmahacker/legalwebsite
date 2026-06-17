import { z } from "zod";

export const allowedUploadMimeTypes = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png"
] as const;

export const uploadMetadataSchema = z.object({
  matterReference: z.string().trim().max(80).optional()
});

export const maxUploadBytes = 10 * 1024 * 1024;
