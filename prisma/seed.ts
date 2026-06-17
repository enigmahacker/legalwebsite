import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const knowledge = [
  {
    title: "Patne Legal Client Intake Principles",
    source: "Patne Legal internal public-facing guidance",
    jurisdiction: "India",
    practiceArea: "Dispute Resolution",
    content:
      "For early dispute assessment, clients should preserve contracts, notices, correspondence, payment records, board approvals, and evidence of performance. Counsel should identify limitation risks, jurisdiction clauses, arbitration agreements, governing law, interim relief needs, and settlement posture before recommending litigation or arbitration strategy."
  },
  {
    title: "Cross-Border Transaction Readiness",
    source: "Patne Legal internal public-facing guidance",
    jurisdiction: "India",
    practiceArea: "Corporate",
    content:
      "Cross-border transaction planning should align term sheets, foreign exchange compliance, beneficial ownership checks, tax coordination, sectoral caps, employment transfer risks, intellectual property ownership, data protection duties, and post-closing integration obligations. Early diligence reduces signing delays and allocates risk with clearer covenants and conditions precedent."
  },
  {
    title: "AI Assistant Safety Policy",
    source: "Patne Legal assistant operating policy",
    jurisdiction: "Global",
    practiceArea: "Legal Operations",
    content:
      "The Patne Legal Assistant provides general legal information and matter-preparation guidance. It must not represent that an attorney-client relationship exists, must not guarantee outcomes, must not fabricate legal authorities, and must encourage qualified counsel review before decisions are made. It should ask clarifying questions when jurisdiction, facts, or objectives are unclear."
  }
];

function estimateTokens(value: string): number {
  return Math.ceil(value.split(/\s+/).filter(Boolean).length * 1.35);
}

async function main(): Promise<void> {
  const adminEmail = "admin@patnelegal.example";
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!existingAdmin) {
    await prisma.user.create({
      data: {
        email: adminEmail,
        name: "Patne Legal Administrator",
        passwordHash: await bcrypt.hash("ChangeMe-PatneLegal-2026!", 12),
        role: "ADMIN"
      }
    });
  }

  for (const item of knowledge) {
    const existing = await prisma.legalKnowledgeDocument.findFirst({
      where: {
        title: item.title,
        source: item.source
      }
    });

    if (existing) {
      continue;
    }

    await prisma.legalKnowledgeDocument.create({
      data: {
        title: item.title,
        source: item.source,
        jurisdiction: item.jurisdiction,
        practiceArea: item.practiceArea,
        confidentiality: "PUBLIC",
        status: "PUBLISHED",
        chunks: {
          create: {
            content: item.content,
            tokenEstimate: estimateTokens(item.content),
            metadata: {
              seeded: true
            }
          }
        }
      }
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
