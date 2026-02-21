// ============================================================
// Shared types for PMP Quiz Static
// ============================================================

export interface Question {
  id: string;
  chapterSlug: string;
  domain: "PEOPLE" | "PROCESS" | "BUSINESS_ENVIRONMENT";
  performanceDomain: string;
  focusArea: "INITIATING" | "PLANNING" | "EXECUTING" | "MONITORING_CONTROLLING" | "CLOSING";
  approach: "PREDICTIVE" | "AGILE" | "HYBRID";
  difficulty: "MODERATE" | "HARD" | "VERY_HARD" | "EXTREME";
  questionType: "SINGLE_ANSWER" | "FIRST" | "MOST_APPROPRIATE" | "SELECT_TWO" | "MATCHING" | "MINI_CASE_CLUSTER";
  industry: string;
  scenarioText: string;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: string;
  explanation: string;
  whyOthersWrong: Record<string, string>;
  principle: string;
  pmpReference: string;
  tags: string[];
}

export interface Chapter {
  slug: string;
  name: string;
  order: number;
  questionCount: number;
}

export type ExamMode = "full" | "chapter" | "learning";

export interface ExamConfig {
  mode: ExamMode;
  chapterSlug?: string;
  questionCount: number;
  timeLimitSec: number;
}

export interface AnswerRecord {
  questionId: string;
  selectedAnswer: string;
  isCorrect: boolean;
  timeSpentSec: number;
}

export interface Profile {
  id?: number;
  name: string;
  createdAt: string;
}

export interface AttemptRecord {
  id?: number;
  profileId: number;
  mode: ExamMode;
  chapterSlug?: string;
  questionCount: number;
  totalCorrect: number;
  score: number;
  timeSpent: number;
  startedAt: string;
  completedAt: string;
  answers: AnswerRecord[];
}

export interface InProgressExam {
  key: string; // profileId-mode-chapterSlug
  profileId: number;
  mode: ExamMode;
  chapterSlug?: string;
  questionIds: string[];
  answers: Record<string, string>;
  flags: string[];
  timeRemaining: number;
  currentIndex: number;
  startedAt: string;
  timeLimitSec: number;
}

export interface WeaknessRecord {
  id?: number;
  profileId: number;
  chapterSlug: string;
  domain: string;
  focusArea: string;
  questionType: string;
  approach: string;
  totalSeen: number;
  totalCorrect: number;
  accuracyPct: number;
  streakWrong: number;
  overconfidence: number;
  avgTimeSpentSec: number;
  lastAnsweredAt: string;
}

export interface BlueprintSnapshot {
  domain_targets: Record<string, number>;
  type_caps: Record<string, number>;
  difficulty_mix: Record<string, number>;
  approach_mix: Record<string, number>;
  actual_counts: {
    domains: Record<string, number>;
    types: Record<string, number>;
    difficulties: Record<string, number>;
    approaches: Record<string, number>;
  };
}

// Constants — adapted for 97-question beta bank
export const BETA_QUESTION_COUNT = 97;

export const EXAM_CONFIGS: Record<ExamMode, (chapterSlug?: string) => ExamConfig> = {
  full: () => ({
    mode: "full",
    // Use all available questions (97 in beta) instead of 180
    questionCount: BETA_QUESTION_COUNT,
    timeLimitSec: Math.round((BETA_QUESTION_COUNT / 180) * 230 * 60), // ~124 min proportional
  }),
  chapter: (chapterSlug) => ({
    mode: "chapter",
    chapterSlug,
    questionCount: 0, // Will be set to chapter's actual count
    timeLimitSec: 0, // Will be calculated per-question
  }),
  learning: (chapterSlug) => ({
    mode: "learning",
    chapterSlug,
    questionCount: 10,
    timeLimitSec: 0, // Untimed
  }),
};

// Per-question time allocation (seconds)
export const TIME_PER_QUESTION = 77; // 230min / 180q ≈ 77s

export const ANTI_PATTERN_THRESHOLDS = {
  INDUSTRY_ROTATION_WINDOW: 3,
  MAX_SAME_DIFFICULTY_IN_ROW: 5,
} as const;

export const STUDY_PLAN_CONFIG = {
  RECENCY_DECAY_RATE: 0.1,
  RUSH_TIME_THRESHOLD_SEC: 20,
  SLOW_TIME_THRESHOLD_SEC: 180,
  RUSH_PENALTY: 1.3,
  SLOW_PENALTY: 1.1,
  HIGH_WEAKNESS_THRESHOLD: 0.7,
  MID_WEAKNESS_THRESHOLD: 0.4,
  SESSION_SIZES: { high: 15, mid: 10, low: 5 } as Record<string, number>,
  REPETITION_DAYS: { high: 1, mid: 3, low: 7 } as Record<string, number>,
} as const;

export const INDUSTRIES = [
  "Construction", "Software Development", "Healthcare", "Financial Services",
  "Manufacturing", "Telecommunications", "Government/Defense", "Energy/Utilities",
  "Retail/E-commerce", "Aerospace", "Pharmaceutical", "Education",
  "Automotive", "Real Estate", "Media & Entertainment",
  "Logistics & Supply Chain", "Agriculture", "Mining", "Insurance", "Non-profit/NGO",
] as const;
