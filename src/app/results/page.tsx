"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import { getAttempt } from "@/lib/db";
import { loadQuestions } from "@/lib/questions";
import type { AttemptRecord, Question } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { formatTime, formatPercentage } from "@/lib/utils";
import { CheckCircle, XCircle, ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";
import Link from "next/link";

function ResultsInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const attemptId = Number(searchParams.get("id"));

  const [attempt, setAttempt] = useState<AttemptRecord | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedQ, setExpandedQ] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!attemptId) return;
      const [att, allQ] = await Promise.all([
        getAttempt(attemptId),
        loadQuestions(),
      ]);
      if (att) setAttempt(att);
      setQuestions(allQ);
      setLoading(false);
    }
    load();
  }, [attemptId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <p className="text-gray-400">Result not found.</p>
        <Link href="/"><Button variant="outline">Go Home</Button></Link>
      </div>
    );
  }

  const { totalCorrect, questionCount, score, timeSpent, answers: answerRecords, mode, chapterSlug } = attempt;
  const incorrect = questionCount - totalCorrect;
  const passed = score >= 60;

  // Group by domain
  const domainStats: Record<string, { correct: number; total: number }> = {};
  const chapterStats: Record<string, { correct: number; total: number }> = {};
  for (const ar of answerRecords) {
    const q = questions.find((x) => x.id === ar.questionId);
    if (!q) continue;
    if (!domainStats[q.domain]) domainStats[q.domain] = { correct: 0, total: 0 };
    domainStats[q.domain].total++;
    if (ar.isCorrect) domainStats[q.domain].correct++;
    if (!chapterStats[q.chapterSlug]) chapterStats[q.chapterSlug] = { correct: 0, total: 0 };
    chapterStats[q.chapterSlug].total++;
    if (ar.isCorrect) chapterStats[q.chapterSlug].correct++;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <button onClick={() => router.push("/")} className="flex items-center gap-2 text-gray-400 hover:text-white text-sm">
        <ArrowLeft className="h-4 w-4" /> Back to Home
      </button>

      {/* Score Summary */}
      <Card className={passed ? "border-emerald-500/30" : "border-red-500/30"}>
        <CardContent className="pt-8 pb-8 text-center space-y-4">
          <div className={`text-6xl font-bold ${passed ? "text-emerald-400" : "text-red-400"}`}>
            {score.toFixed(1)}%
          </div>
          <p className={`text-lg font-medium ${passed ? "text-emerald-300" : "text-red-300"}`}>
            {passed ? "Passing Score" : "Below Passing Threshold"}
          </p>
          <div className="flex items-center justify-center gap-6 text-sm text-gray-400">
            <span className="flex items-center gap-1.5">
              <CheckCircle className="h-4 w-4 text-emerald-400" /> {totalCorrect} correct
            </span>
            <span className="flex items-center gap-1.5">
              <XCircle className="h-4 w-4 text-red-400" /> {incorrect} incorrect
            </span>
            {timeSpent > 0 && <span>Time: {formatTime(timeSpent)}</span>}
          </div>
          <div className="text-xs text-gray-500">
            {mode === "full" ? "Full Exam" : mode === "chapter" ? `Chapter: ${chapterSlug}` : "Learning Mode"} | {questionCount} questions
          </div>
        </CardContent>
      </Card>

      {/* Domain Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Performance by Domain</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {Object.entries(domainStats).map(([domain, { correct, total }]) => {
            const pct = (correct / total) * 100;
            return (
              <div key={domain} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-300">{domain.replace(/_/g, " ")}</span>
                  <span className="text-gray-400">{correct}/{total} ({formatPercentage(pct)})</span>
                </div>
                <Progress value={pct} />
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Chapter Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Performance by Chapter</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {Object.entries(chapterStats).map(([slug, { correct, total }]) => {
            const pct = (correct / total) * 100;
            return (
              <div key={slug} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-300">{slug}</span>
                  <span className="text-gray-400">{correct}/{total} ({formatPercentage(pct)})</span>
                </div>
                <Progress value={pct} />
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Question Review */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Question Review</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {answerRecords.map((ar, i) => {
            const q = questions.find((x) => x.id === ar.questionId);
            if (!q) return null;
            const isExpanded = expandedQ === ar.questionId;
            return (
              <div key={ar.questionId} className="border border-gray-700/50 rounded-lg overflow-hidden">
                <button
                  onClick={() => setExpandedQ(isExpanded ? null : ar.questionId)}
                  className="w-full flex items-center justify-between p-3 text-left hover:bg-gray-800/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-500 w-6">{i + 1}</span>
                    {ar.isCorrect ? (
                      <CheckCircle className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-400 flex-shrink-0" />
                    )}
                    <span className="text-sm text-gray-300 line-clamp-1">{q.questionText}</span>
                  </div>
                  {isExpanded ? <ChevronUp className="h-4 w-4 text-gray-500" /> : <ChevronDown className="h-4 w-4 text-gray-500" />}
                </button>
                {isExpanded && (
                  <div className="px-3 pb-4 space-y-3 border-t border-gray-800 pt-3">
                    <div className="flex items-center gap-4 text-xs">
                      <span>Your answer: <Badge variant={ar.isCorrect ? "success" : "destructive"}>{ar.selectedAnswer || "—"}</Badge></span>
                      <span>Correct: <Badge variant="success">{q.correctAnswer}</Badge></span>
                    </div>
                    <p className="text-sm text-gray-400">{q.explanation}</p>
                    <p className="text-xs text-gray-600">Ref: {q.pmpReference}</p>
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-3 justify-center">
        <Link href="/exam"><Button variant="outline">New Exam</Button></Link>
        <Link href="/study-plan"><Button>View Study Plan</Button></Link>
      </div>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ResultsInner />
    </Suspense>
  );
}
