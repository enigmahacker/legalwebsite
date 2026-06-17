import "server-only";

import { prisma } from "@/lib/prisma";

export type RetrievedLegalContext = {
  id: string;
  title: string;
  source: string;
  jurisdiction: string;
  practiceArea: string;
  content: string;
  score: number;
};

type RetrievalInput = {
  query: string;
  jurisdiction?: string;
  practiceArea?: string;
  limit?: number;
};

const STOP_WORDS = new Set([
  "about",
  "after",
  "again",
  "against",
  "also",
  "between",
  "could",
  "from",
  "have",
  "into",
  "legal",
  "matter",
  "need",
  "should",
  "that",
  "their",
  "there",
  "this",
  "what",
  "when",
  "where",
  "which",
  "with",
  "would",
  "your"
]);

export async function retrieveLegalContext(input: RetrievalInput): Promise<RetrievedLegalContext[]> {
  const terms = tokenize(input.query).slice(0, 12);

  if (terms.length === 0) {
    return [];
  }

  const candidates = await prisma.legalKnowledgeChunk.findMany({
    where: {
      document: {
        status: "PUBLISHED",
        confidentiality: "PUBLIC",
        jurisdiction: input.jurisdiction
          ? {
              in: [input.jurisdiction, "Global"],
              mode: "insensitive"
            }
          : undefined,
        practiceArea: input.practiceArea
          ? {
              contains: input.practiceArea,
              mode: "insensitive"
            }
          : undefined
      },
      OR: terms.map((term) => ({
        content: {
          contains: term,
          mode: "insensitive"
        }
      }))
    },
    include: {
      document: true
    },
    take: 40,
    orderBy: {
      updatedAt: "desc"
    }
  });

  return candidates
    .map((candidate) => {
      const haystack = `${candidate.document.title} ${candidate.document.practiceArea} ${candidate.content}`.toLowerCase();
      const score = terms.reduce((current, term) => current + countOccurrences(haystack, term), 0);

      return {
        id: candidate.id,
        title: candidate.document.title,
        source: candidate.document.source,
        jurisdiction: candidate.document.jurisdiction,
        practiceArea: candidate.document.practiceArea,
        content: candidate.content,
        score
      };
    })
    .filter((candidate) => candidate.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, input.limit ?? 4);
}

function tokenize(value: string): string[] {
  const uniqueTerms = new Set<string>();

  for (const rawTerm of value.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []) {
    if (!STOP_WORDS.has(rawTerm)) {
      uniqueTerms.add(rawTerm);
    }
  }

  return [...uniqueTerms];
}

function countOccurrences(value: string, term: string): number {
  let count = 0;
  let position = value.indexOf(term);

  while (position !== -1) {
    count += 1;
    position = value.indexOf(term, position + term.length);
  }

  return count;
}
