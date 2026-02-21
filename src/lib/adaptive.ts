import type { WeaknessRecord, Question } from "./types";
import { STUDY_PLAN_CONFIG } from "./types";
import { getOrCreateWeakness, updateWeakness, getWeaknesses } from "./db";

/**
 * Update weakness tracking after a question is answered.
 * Pure client-side — uses IndexedDB.
 */
export async function updateWeaknessAfterAnswer(
  profileId: number,
  question: Question,
  isCorrect: boolean,
  timeSpentSec: number
): Promise<void> {
  const record = await getOrCreateWeakness(
    profileId,
    question.chapterSlug,
    question.domain,
    question.focusArea,
    question.questionType,
    question.approach
  );

  const totalSeen = record.totalSeen + 1;
  const totalCorrect = record.totalCorrect + (isCorrect ? 1 : 0);
  const accuracyPct = (totalCorrect / totalSeen) * 100;

  // Overconfidence detection
  let overconfidence = record.overconfidence;
  if (!isCorrect && timeSpentSec < 30) {
    overconfidence = Math.min(1, overconfidence + 0.1);
  } else if (isCorrect && timeSpentSec > 120) {
    overconfidence = Math.max(0, overconfidence - 0.05);
  }

  // Streak tracking
  const streakWrong = isCorrect ? 0 : record.streakWrong + 1;

  // Rolling average time
  const prevAvg = record.avgTimeSpentSec || timeSpentSec;
  const avgTimeSpentSec = prevAvg + (timeSpentSec - prevAvg) / totalSeen;

  await updateWeakness({
    ...record,
    totalSeen,
    totalCorrect,
    accuracyPct,
    streakWrong,
    overconfidence,
    avgTimeSpentSec,
    lastAnsweredAt: new Date().toISOString(),
  });
}

/**
 * Compute weakness score using the adaptive formula.
 */
export function computeWeaknessScore(w: WeaknessRecord): number {
  if (w.totalSeen === 0) return 0;

  const wrongRate = 1 - w.accuracyPct / 100;

  // Recency weight: exponential decay
  const daysSinceLastAnswer = w.lastAnsweredAt
    ? (Date.now() - new Date(w.lastAnsweredAt).getTime()) /
      (1000 * 60 * 60 * 24)
    : 30;
  const recencyWeight = Math.exp(
    -STUDY_PLAN_CONFIG.RECENCY_DECAY_RATE * daysSinceLastAnswer
  );

  const difficultyWeight = 1.0;

  // Time penalty
  const avgTime = w.avgTimeSpentSec || 60;
  let timePenalty = 1.0;
  if (
    avgTime < STUDY_PLAN_CONFIG.RUSH_TIME_THRESHOLD_SEC &&
    wrongRate > 0.5
  ) {
    timePenalty = STUDY_PLAN_CONFIG.RUSH_PENALTY;
  } else if (
    avgTime > STUDY_PLAN_CONFIG.SLOW_TIME_THRESHOLD_SEC &&
    wrongRate > 0.5
  ) {
    timePenalty = STUDY_PLAN_CONFIG.SLOW_PENALTY;
  }

  // Overconfidence factor
  const overconfidenceFactor = 1 + w.overconfidence * 0.5;

  return (
    wrongRate *
    recencyWeight *
    difficultyWeight *
    timePenalty *
    overconfidenceFactor *
    Math.log(w.totalSeen + 1)
  );
}

export interface StudyPlanItem {
  chapterSlug: string;
  domain: string;
  focusArea: string;
  questionType: string;
  priority: number;
  weaknessScore: number;
  accuracyPct: number;
  totalSeen: number;
  sessionSize: number;
  repetitionDays: number;
  reason: string;
}

/**
 * Generate a study plan based on weakness tracking.
 */
export async function generateStudyPlan(
  profileId: number
): Promise<StudyPlanItem[]> {
  const weaknesses = await getWeaknesses(profileId);
  if (weaknesses.length === 0) return [];

  const scored = weaknesses
    .map((w) => ({ ...w, weaknessScore: computeWeaknessScore(w) }))
    .filter((w) => w.weaknessScore > 0)
    .sort((a, b) => b.weaknessScore - a.weaknessScore)
    .slice(0, 5);

  return scored.map((w, i) => {
    let tier: string;
    let sessionSize: number;
    let repetitionDays: number;

    if (w.weaknessScore > STUDY_PLAN_CONFIG.HIGH_WEAKNESS_THRESHOLD) {
      tier = "high";
      sessionSize = STUDY_PLAN_CONFIG.SESSION_SIZES.high;
      repetitionDays = STUDY_PLAN_CONFIG.REPETITION_DAYS.high;
    } else if (w.weaknessScore > STUDY_PLAN_CONFIG.MID_WEAKNESS_THRESHOLD) {
      tier = "mid";
      sessionSize = STUDY_PLAN_CONFIG.SESSION_SIZES.mid;
      repetitionDays = STUDY_PLAN_CONFIG.REPETITION_DAYS.mid;
    } else {
      tier = "low";
      sessionSize = STUDY_PLAN_CONFIG.SESSION_SIZES.low;
      repetitionDays = STUDY_PLAN_CONFIG.REPETITION_DAYS.low;
    }

    return {
      chapterSlug: w.chapterSlug,
      domain: w.domain,
      focusArea: w.focusArea,
      questionType: w.questionType,
      priority: i + 1,
      weaknessScore: w.weaknessScore,
      accuracyPct: w.accuracyPct,
      totalSeen: w.totalSeen,
      sessionSize,
      repetitionDays,
      reason: `Accuracy ${w.accuracyPct.toFixed(0)}% across ${w.totalSeen} questions in ${w.chapterSlug}/${w.focusArea} (${tier} priority). Focus on ${w.questionType} questions.`,
    };
  });
}
