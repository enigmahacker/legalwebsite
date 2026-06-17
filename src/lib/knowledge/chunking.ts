export type KnowledgeChunkInput = {
  heading?: string;
  content: string;
  tokenEstimate: number;
};

const TARGET_CHARS = 1400;
const OVERLAP_CHARS = 160;

export function estimateTokenCount(value: string): number {
  return Math.max(1, Math.ceil(value.trim().split(/\s+/).filter(Boolean).length * 1.35));
}

export function createKnowledgeChunks(content: string): KnowledgeChunkInput[] {
  const normalized = content.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").trim();
  const paragraphs = normalized.split(/\n{2,}/).map((paragraph) => paragraph.trim()).filter(Boolean);
  const chunks: KnowledgeChunkInput[] = [];
  let buffer = "";

  for (const paragraph of paragraphs.length > 0 ? paragraphs : [normalized]) {
    if (buffer.length + paragraph.length + 2 <= TARGET_CHARS) {
      buffer = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
      continue;
    }

    if (buffer) {
      chunks.push(toChunk(buffer));
      buffer = buffer.slice(Math.max(0, buffer.length - OVERLAP_CHARS));
    }

    if (paragraph.length <= TARGET_CHARS) {
      buffer = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
      continue;
    }

    for (let index = 0; index < paragraph.length; index += TARGET_CHARS - OVERLAP_CHARS) {
      chunks.push(toChunk(paragraph.slice(index, index + TARGET_CHARS)));
    }
    buffer = "";
  }

  if (buffer) {
    chunks.push(toChunk(buffer));
  }

  return chunks;
}

function toChunk(content: string): KnowledgeChunkInput {
  const trimmed = content.trim();
  return {
    content: trimmed,
    tokenEstimate: estimateTokenCount(trimmed)
  };
}
