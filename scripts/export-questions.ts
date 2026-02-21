/**
 * Export questions from the existing TypeScript source files to JSON
 * with stable IDs in the format: {chapterSlug}-{NNN}
 *
 * Run from pmp-exam-platform dir:
 *   npx tsx ../pmp-quiz-static/scripts/export-questions.ts
 *
 * Or from pmp-quiz-static dir:
 *   npx tsx scripts/export-questions.ts
 */
import * as fs from "fs";
import * as path from "path";
import { pathToFileURL } from "url";

const engineDir = path.join(__dirname, "..", "..", "pmp-exam-platform", "src", "lib", "engine");

async function main() {
  const allQuestionsPath = path.join(engineDir, "all-questions.ts");

  if (!fs.existsSync(allQuestionsPath)) {
    console.error("Cannot find all-questions.ts at:", allQuestionsPath);
    process.exit(1);
  }

  // Use file:// URL for Windows compatibility with ESM
  const fileUrl = pathToFileURL(allQuestionsPath).href;
  const { ALL_QUESTIONS } = await import(fileUrl);

  // Assign stable IDs per chapter
  const chapterCounts: Record<string, number> = {};
  const questions = ALL_QUESTIONS.map((q: Record<string, unknown>) => {
    const slug = q.chapterSlug as string;
    const count = (chapterCounts[slug] ?? 0) + 1;
    chapterCounts[slug] = count;
    const id = `${slug}-${String(count).padStart(3, "0")}`;
    return { id, ...q };
  });

  // Build chapters.json from the questions
  const chapterSlugs = [
    "governance-integration",
    "scope",
    "schedule",
    "finance",
    "stakeholders",
    "resources-team",
    "risk",
    "quality",
    "procurement",
    "closing-benefits",
  ];

  const chapterNames: Record<string, string> = {
    "governance-integration": "Governance & Integration",
    scope: "Scope Management",
    schedule: "Schedule Management",
    finance: "Finance & Cost Management",
    stakeholders: "Stakeholder Engagement",
    "resources-team": "Resources & Team",
    risk: "Risk Management",
    quality: "Quality Management",
    procurement: "Procurement Management",
    "closing-benefits": "Closing & Benefits Realization",
  };

  const chapters = chapterSlugs.map((slug, i) => ({
    slug,
    name: chapterNames[slug],
    order: i + 1,
    questionCount: chapterCounts[slug] ?? 0,
  }));

  // Write output
  const outDir = path.join(__dirname, "..", "public", "data");
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(
    path.join(outDir, "questions.json"),
    JSON.stringify(questions, null, 2)
  );
  fs.writeFileSync(
    path.join(outDir, "chapters.json"),
    JSON.stringify(chapters, null, 2)
  );

  console.log(`Exported ${questions.length} questions with stable IDs`);
  console.log(`Exported ${chapters.length} chapters`);
  console.log("Chapter distribution:");
  for (const ch of chapters) {
    console.log(`  ${ch.slug}: ${ch.questionCount} questions`);
  }
}

main().catch(console.error);
