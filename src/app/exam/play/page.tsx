"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect, useCallback, useRef, Suspense } from "react";
import { useProfile } from "@/lib/profile-context";
import { loadQuestions } from "@/lib/questions";
import { assembleExam } from "@/lib/exam-engine";
import {
  saveInProgressExam,
  getInProgressExam,
  deleteInProgressExam,
  saveAttempt,
  getRecentAttempts,
} from "@/lib/db";
import { updateWeaknessAfterAnswer } from "@/lib/adaptive";
import type { Question, ExamMode, AnswerRecord, InProgressExam } from "@/lib/types";
import { formatTime } from "@/lib/utils";

type QuestionStatus = "unanswered" | "answered" | "flagged" | "current";
const OPTION_KEYS = ["A", "B", "C", "D"] as const;

function getOptionText(q: Question, key: string): string {
  const map: Record<string, string> = {
    A: q.optionA, B: q.optionB, C: q.optionC, D: q.optionD,
  };
  return map[key];
}

function ExamPlayInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { activeProfile } = useProfile();

  const mode = (searchParams.get("mode") || "full") as ExamMode;
  const chapterSlug = searchParams.get("chapter") || undefined;
  const isResume = searchParams.get("resume") === "1";
  const isLearning = mode === "learning";

  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [timeLeft, setTimeLeft] = useState(0);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [showExplanation, setShowExplanation] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [timeLimitSec, setTimeLimitSec] = useState(0);

  // Track per-question time
  const questionStartTime = useRef(Date.now());
  const questionTimes = useRef<Record<string, number>>({});
  const profileId = activeProfile?.id;

  // Initialize exam
  useEffect(() => {
    if (!profileId) return;
    async function init() {
      const allQuestions = await loadQuestions();

      if (isResume) {
        const saved = await getInProgressExam(profileId!, mode, chapterSlug);
        if (saved) {
          const qMap = new Map(allQuestions.map((q) => [q.id, q]));
          const ordered = saved.questionIds
            .map((id) => qMap.get(id))
            .filter((q): q is Question => !!q);
          setQuestions(ordered);
          setAnswers(saved.answers);
          setFlagged(new Set(saved.flags));
          setTimeLeft(saved.timeRemaining);
          setCurrentIndex(saved.currentIndex);
          setTimeLimitSec(saved.timeLimitSec);
          setLoading(false);
          return;
        }
      }

      // Get recently seen question IDs to prefer unseen
      const recentAttempts = await getRecentAttempts(profileId!, 3);
      const seenIds = new Set(
        recentAttempts.flatMap((a) => a.answers.map((ans) => ans.questionId))
      );

      const exam = assembleExam(allQuestions, mode, chapterSlug, seenIds);
      setQuestions(exam.questions);
      setTimeLeft(exam.config.timeLimitSec);
      setTimeLimitSec(exam.config.timeLimitSec);
      setLoading(false);
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  // Timer countdown (skip for learning mode / untimed)
  useEffect(() => {
    if (loading || timeLimitSec === 0 || timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          handleSubmitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, timeLimitSec]);

  // Auto-save in-progress exam to IndexedDB every 5 seconds
  useEffect(() => {
    if (loading || !profileId || questions.length === 0) return;
    const interval = setInterval(() => {
      saveInProgressExam({
        key: "",
        profileId: profileId!,
        mode,
        chapterSlug,
        questionIds: questions.map((q) => q.id),
        answers,
        flags: Array.from(flagged),
        timeRemaining: timeLeft,
        currentIndex,
        startedAt: new Date().toISOString(),
        timeLimitSec,
      });
    }, 5000);
    return () => clearInterval(interval);
  }, [loading, profileId, questions, answers, flagged, timeLeft, currentIndex, mode, chapterSlug, timeLimitSec]);

  // Track question time when navigating
  useEffect(() => {
    questionStartTime.current = Date.now();
  }, [currentIndex]);

  const recordQuestionTime = useCallback(() => {
    if (questions.length === 0) return;
    const qId = questions[currentIndex]?.id;
    if (!qId) return;
    const elapsed = (Date.now() - questionStartTime.current) / 1000;
    questionTimes.current[qId] = (questionTimes.current[qId] || 0) + elapsed;
    questionStartTime.current = Date.now();
  }, [currentIndex, questions]);

  const handleAnswerSelect = useCallback(
    (questionId: string, selectedKey: string) => {
      setAnswers((prev) => ({ ...prev, [questionId]: selectedKey }));
      if (isLearning) {
        setShowExplanation(true);
      }
    },
    [isLearning]
  );

  const handleFlagToggle = useCallback((questionId: string) => {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  }, []);

  const handleSubmitExam = useCallback(async () => {
    if (!profileId || questions.length === 0 || submitting) return;
    setSubmitting(true);
    recordQuestionTime();

    // Calculate results
    const answerRecords: AnswerRecord[] = questions.map((q) => {
      const selected = answers[q.id] || "";
      return {
        questionId: q.id,
        selectedAnswer: selected,
        isCorrect: selected === q.correctAnswer,
        timeSpentSec: questionTimes.current[q.id] || 0,
      };
    });

    const totalCorrect = answerRecords.filter((a) => a.isCorrect).length;
    const score = (totalCorrect / questions.length) * 100;
    const timeSpent = timeLimitSec > 0 ? timeLimitSec - timeLeft : 0;

    // Save attempt
    const attemptId = await saveAttempt({
      profileId: profileId!,
      mode,
      chapterSlug,
      questionCount: questions.length,
      totalCorrect,
      score,
      timeSpent,
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      answers: answerRecords,
    });

    // Update weakness tracking for each answered question
    for (const ar of answerRecords) {
      if (!ar.selectedAnswer) continue;
      const q = questions.find((x) => x.id === ar.questionId);
      if (q) {
        await updateWeaknessAfterAnswer(profileId!, q, ar.isCorrect, ar.timeSpentSec);
      }
    }

    // Delete in-progress save
    await deleteInProgressExam(profileId!, mode, chapterSlug);

    // Navigate to results
    router.push(`/results?id=${attemptId}`);
  }, [profileId, questions, answers, timeLeft, timeLimitSec, mode, chapterSlug, submitting, recordQuestionTime, router]);

  const getQuestionStatus = (index: number): QuestionStatus => {
    if (questions.length === 0) return "unanswered";
    const q = questions[index];
    if (index === currentIndex) return "current";
    if (flagged.has(q.id)) return "flagged";
    if (answers[q.id]) return "answered";
    return "unanswered";
  };

  const statusColors: Record<QuestionStatus, string> = {
    current: "bg-indigo-600 text-white ring-2 ring-indigo-400",
    answered: "bg-emerald-600/80 text-white",
    flagged: "bg-amber-500/80 text-white",
    unanswered: "bg-gray-700 text-gray-300 hover:bg-gray-600",
  };

  const answeredCount = questions.filter((q) => answers[q.id]).length;

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-lg text-gray-300">
            {isResume ? "Resuming your exam..." : "Assembling your exam..."}
          </p>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-400 text-lg mb-4">No questions available</p>
          <button onClick={() => router.push("/exam")} className="px-6 py-2 bg-indigo-600 rounded-lg">
            Back to Exam Selection
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;
  const progressPercent = (answeredCount / totalQuestions) * 100;
  const isTimeLow = timeLimitSec > 0 && timeLeft < 600;
  const isAnswered = !!answers[currentQuestion.id];

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      {/* Top Bar */}
      <header className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-semibold text-indigo-400">
            {mode === "full" ? "Full Exam" : mode === "chapter" ? "Chapter Mode" : "Learning Mode"}
          </h1>
          <span className="text-sm text-gray-400">
            Q {currentIndex + 1} / {totalQuestions}
          </span>
        </div>
        <div className="flex items-center gap-4">
          {timeLimitSec > 0 && (
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-mono font-medium ${isTimeLow ? "bg-red-900/50 text-red-400 animate-pulse" : "bg-gray-800 text-gray-200"}`}>
              {formatTime(timeLeft)}
            </div>
          )}
          {isLearning && (
            <span className="text-xs bg-purple-600/20 text-purple-400 px-2 py-1 rounded">Untimed</span>
          )}
          <button onClick={() => setShowSidebar(!showSidebar)} className="text-gray-400 hover:text-white text-sm hidden md:block">
            {showSidebar ? "Hide Nav" : "Show Nav"}
          </button>
          <button onClick={() => setShowConfirmModal(true)} className="px-4 py-1.5 bg-red-600/80 hover:bg-red-600 text-white rounded-lg text-sm font-medium transition-colors">
            {isLearning ? "Finish" : "Submit Exam"}
          </button>
        </div>
      </header>

      {/* Progress Bar */}
      <div className="w-full bg-gray-800 h-1.5 flex-shrink-0">
        <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300" style={{ width: `${progressPercent}%` }} />
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Question Area */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8 lg:p-12">
          <div className="max-w-3xl mx-auto">
            {/* Scenario */}
            {currentQuestion.scenarioText && (
              <div className="mb-6 p-5 bg-gray-900 border border-gray-800 rounded-xl">
                <p className="text-xs uppercase tracking-wider text-indigo-400 font-semibold mb-2">Scenario</p>
                <p className="text-gray-300 leading-relaxed text-sm">{currentQuestion.scenarioText}</p>
              </div>
            )}

            {/* Question Type Badge */}
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs px-2 py-0.5 rounded bg-gray-800 text-gray-400">
                {currentQuestion.questionType.replace(/_/g, " ")}
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-gray-800 text-gray-400">
                {currentQuestion.difficulty.replace(/_/g, " ")}
              </span>
            </div>

            {/* Question */}
            <h2 className="text-lg font-medium text-white leading-relaxed mb-8">
              {currentQuestion.questionText}
            </h2>

            {/* Options */}
            <div className="space-y-3">
              {OPTION_KEYS.map((key) => {
                const text = getOptionText(currentQuestion, key);
                const isSelected = answers[currentQuestion.id] === key;
                const showResult = isLearning && showExplanation && isAnswered;
                const isCorrectOption = currentQuestion.correctAnswer.includes(key);
                let optionStyle = "";
                if (showResult) {
                  if (isCorrectOption) optionStyle = "border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/50";
                  else if (isSelected && !isCorrectOption) optionStyle = "border-red-500 bg-red-500/10 ring-1 ring-red-500/50";
                  else optionStyle = "border-gray-700 bg-gray-900/50 opacity-50";
                } else if (isSelected) {
                  optionStyle = "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/50";
                } else {
                  optionStyle = "border-gray-700 bg-gray-900/50 hover:border-gray-600 hover:bg-gray-800/50";
                }

                return (
                  <button
                    key={key}
                    onClick={() => !showResult && handleAnswerSelect(currentQuestion.id, key)}
                    disabled={showResult}
                    className={`w-full text-left p-4 rounded-xl border transition-all duration-200 flex items-start gap-4 ${optionStyle}`}
                  >
                    <span className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
                      showResult && isCorrectOption ? "bg-emerald-600 text-white" :
                      showResult && isSelected && !isCorrectOption ? "bg-red-600 text-white" :
                      isSelected ? "bg-indigo-600 text-white" : "bg-gray-700 text-gray-300"
                    }`}>
                      {key}
                    </span>
                    <span className={`text-sm leading-relaxed pt-1 ${isSelected || (showResult && isCorrectOption) ? "text-white" : "text-gray-300"}`}>
                      {text}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Learning Mode Explanation */}
            {isLearning && showExplanation && isAnswered && (
              <div className="mt-6 p-5 bg-gray-900 border border-gray-700 rounded-xl space-y-3">
                <h3 className="text-sm font-semibold text-emerald-400 uppercase tracking-wider">Explanation</h3>
                <p className="text-gray-300 text-sm leading-relaxed">{currentQuestion.explanation}</p>
                {currentQuestion.whyOthersWrong && (
                  <div className="space-y-2 pt-2">
                    <h4 className="text-xs font-semibold text-gray-500 uppercase">Why others are wrong:</h4>
                    {Object.entries(currentQuestion.whyOthersWrong).map(([key, reason]) => (
                      <p key={key} className="text-xs text-gray-400">
                        <span className="text-gray-500 font-medium">{key}:</span> {reason}
                      </p>
                    ))}
                  </div>
                )}
                <p className="text-xs text-gray-500">
                  Principle: {currentQuestion.principle} | Ref: {currentQuestion.pmpReference}
                </p>
              </div>
            )}

            {/* Navigation */}
            <div className="flex items-center justify-between mt-10 pt-6 border-t border-gray-800">
              <button
                onClick={() => { recordQuestionTime(); setCurrentIndex((prev) => Math.max(0, prev - 1)); setShowExplanation(false); }}
                disabled={currentIndex === 0}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-sm"
              >
                Previous
              </button>

              {!isLearning && (
                <button
                  onClick={() => handleFlagToggle(currentQuestion.id)}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm transition-colors ${
                    flagged.has(currentQuestion.id)
                      ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  {flagged.has(currentQuestion.id) ? "Unflag" : "Flag for Review"}
                </button>
              )}

              <button
                onClick={() => { recordQuestionTime(); setCurrentIndex((prev) => Math.min(totalQuestions - 1, prev + 1)); setShowExplanation(false); }}
                disabled={currentIndex === totalQuestions - 1}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-sm"
              >
                Next
              </button>
            </div>
          </div>
        </main>

        {/* Sidebar Navigator */}
        {showSidebar && (
          <aside className="hidden md:block w-72 border-l border-gray-800 bg-gray-900/50 overflow-y-auto flex-shrink-0">
            <div className="p-4">
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Navigator</h3>
              <div className="grid grid-cols-2 gap-2 mb-4 text-xs">
                <div className="bg-gray-800 rounded-lg p-2 text-center">
                  <span className="text-emerald-400 font-semibold">{answeredCount}</span>
                  <span className="text-gray-500 ml-1">Done</span>
                </div>
                <div className="bg-gray-800 rounded-lg p-2 text-center">
                  <span className="text-amber-400 font-semibold">{flagged.size}</span>
                  <span className="text-gray-500 ml-1">Flagged</span>
                </div>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {questions.map((_, index) => {
                  const status = getQuestionStatus(index);
                  return (
                    <button
                      key={index}
                      onClick={() => { recordQuestionTime(); setCurrentIndex(index); setShowExplanation(false); }}
                      className={`w-full aspect-square rounded text-xs font-medium transition-all ${statusColors[status]}`}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl p-8 max-w-md w-full mx-4 shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-3">
              {isLearning ? "Finish Learning Session?" : "Submit Exam?"}
            </h3>
            <p className="text-gray-400 text-sm mb-2">
              You have answered <span className="text-white font-semibold">{answeredCount}</span> out of <span className="text-white font-semibold">{totalQuestions}</span> questions.
            </p>
            {answeredCount < totalQuestions && (
              <p className="text-amber-400 text-sm mb-2">
                {totalQuestions - answeredCount} questions are still unanswered.
              </p>
            )}
            {timeLimitSec > 0 && (
              <p className="text-gray-400 text-sm mb-6">Time remaining: {formatTime(timeLeft)}</p>
            )}
            <div className="flex gap-3">
              <button onClick={() => setShowConfirmModal(false)} className="flex-1 px-4 py-2.5 bg-gray-800 text-gray-300 rounded-lg hover:bg-gray-700 transition-colors text-sm font-medium">
                Continue
              </button>
              <button onClick={() => { setShowConfirmModal(false); handleSubmitExam(); }} disabled={submitting} className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium disabled:opacity-50">
                {submitting ? "Saving..." : isLearning ? "Finish" : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExamPlayPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center">
          <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ExamPlayInner />
    </Suspense>
  );
}
