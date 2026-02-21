import type {
  Question,
  ExamMode,
  ExamConfig,
  BlueprintSnapshot,
} from "./types";
import {
  EXAM_CONFIGS,
  ANTI_PATTERN_THRESHOLDS,
  TIME_PER_QUESTION,
} from "./types";

interface AssembledExam {
  questions: Question[];
  config: ExamConfig;
  snapshot: BlueprintSnapshot;
}

/**
 * Assemble an exam from the question bank.
 * Pure client-side — no DB dependency.
 */
export function assembleExam(
  allQuestions: Question[],
  mode: ExamMode,
  chapterSlug?: string,
  seenQuestionIds?: Set<string>
): AssembledExam {
  const config = EXAM_CONFIGS[mode](chapterSlug);

  let pool: Question[];

  if (mode === "chapter" && chapterSlug) {
    pool = allQuestions.filter((q) => q.chapterSlug === chapterSlug);
    config.questionCount = pool.length;
    config.timeLimitSec = pool.length * TIME_PER_QUESTION;
  } else if (mode === "learning" && chapterSlug) {
    pool = allQuestions.filter((q) => q.chapterSlug === chapterSlug);
    config.questionCount = Math.min(10, pool.length);
    config.timeLimitSec = 0; // untimed
  } else {
    // Full exam — use all questions
    pool = [...allQuestions];
  }

  // Prefer unseen questions
  let selected: Question[];
  if (seenQuestionIds && seenQuestionIds.size > 0) {
    const unseen = pool.filter((q) => !seenQuestionIds.has(q.id));
    const seen = pool.filter((q) => seenQuestionIds.has(q.id));
    // Combine unseen first, then seen as filler
    const combined = [...unseen, ...seen];
    selected = combined.slice(0, config.questionCount);
  } else {
    selected = pool.slice(0, config.questionCount);
  }

  // Shuffle with anti-pattern constraints
  const shuffled = applyAntiPatternShuffle(selected);

  // Build snapshot
  const snapshot = buildSnapshot(shuffled);

  return { questions: shuffled, config, snapshot };
}

/**
 * Fisher-Yates shuffle with anti-pattern constraint enforcement.
 */
function applyAntiPatternShuffle(questions: Question[]): Question[] {
  const arr = [...questions];

  // Fisher-Yates shuffle
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  // Apply constraints via swapping
  const maxAttempts = arr.length * 3;
  let attempts = 0;

  while (attempts < maxAttempts) {
    let valid = true;

    for (let i = 1; i < arr.length; i++) {
      // Rule: No same industry within rotation window
      const window = ANTI_PATTERN_THRESHOLDS.INDUSTRY_ROTATION_WINDOW;
      for (let j = Math.max(0, i - window + 1); j < i; j++) {
        if (arr[i].industry === arr[j].industry) {
          const swapIdx = Math.min(
            i + window + Math.floor(Math.random() * 10),
            arr.length - 1
          );
          [arr[i], arr[swapIdx]] = [arr[swapIdx], arr[i]];
          valid = false;
          break;
        }
      }

      // Rule: No more than MAX_SAME_DIFFICULTY_IN_ROW same difficulty in a row
      if (i >= ANTI_PATTERN_THRESHOLDS.MAX_SAME_DIFFICULTY_IN_ROW) {
        let sameCount = 1;
        for (
          let k = i - 1;
          k >= 0 && arr[k].difficulty === arr[i].difficulty;
          k--
        ) {
          sameCount++;
        }
        if (sameCount > ANTI_PATTERN_THRESHOLDS.MAX_SAME_DIFFICULTY_IN_ROW) {
          const swapIdx = Math.min(
            i + 3 + Math.floor(Math.random() * 5),
            arr.length - 1
          );
          [arr[i], arr[swapIdx]] = [arr[swapIdx], arr[i]];
          valid = false;
        }
      }

      // Rule: No more than 3 same domain in a row
      if (i >= 3) {
        if (
          arr[i].domain === arr[i - 1].domain &&
          arr[i].domain === arr[i - 2].domain &&
          arr[i].domain === arr[i - 3].domain
        ) {
          const swapIdx = Math.min(
            i + 2 + Math.floor(Math.random() * 5),
            arr.length - 1
          );
          [arr[i], arr[swapIdx]] = [arr[swapIdx], arr[i]];
          valid = false;
        }
      }
    }

    if (valid) break;
    attempts++;
  }

  return arr;
}

function buildSnapshot(questions: Question[]): BlueprintSnapshot {
  const actual = {
    domains: {} as Record<string, number>,
    types: {} as Record<string, number>,
    difficulties: {} as Record<string, number>,
    approaches: {} as Record<string, number>,
  };

  for (const q of questions) {
    actual.domains[q.domain] = (actual.domains[q.domain] || 0) + 1;
    actual.types[q.questionType] =
      (actual.types[q.questionType] || 0) + 1;
    actual.difficulties[q.difficulty] =
      (actual.difficulties[q.difficulty] || 0) + 1;
    actual.approaches[q.approach] =
      (actual.approaches[q.approach] || 0) + 1;
  }

  const count = questions.length;
  return {
    domain_targets: {
      PEOPLE: Math.round(count * 0.42),
      PROCESS: Math.round(count * 0.50),
      BUSINESS_ENVIRONMENT: Math.round(count * 0.08),
    },
    type_caps: {
      first: Math.round(count * 0.15),
      select_two: Math.round(count * 0.08),
      matching: Math.round(count * 0.03),
    },
    difficulty_mix: {
      moderate: Math.round(count * 0.25),
      hard: Math.round(count * 0.45),
      very_hard: Math.round(count * 0.25),
      extreme: Math.round(count * 0.05),
    },
    approach_mix: {
      predictive: Math.round(count * 0.35),
      agile: Math.round(count * 0.30),
      hybrid: Math.round(count * 0.35),
    },
    actual_counts: actual,
  };
}
