"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { useProfile } from "@/lib/profile-context";
import { loadChapters } from "@/lib/questions";
import { getAllInProgressExams } from "@/lib/db";
import type { Chapter, ExamMode, InProgressExam } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Play, RotateCcw } from "lucide-react";

function ExamPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { activeProfile } = useProfile();
  const mode = (searchParams.get("mode") || "full") as ExamMode;

  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [inProgress, setInProgress] = useState<InProgressExam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const [ch, ip] = await Promise.all([
        loadChapters(),
        activeProfile?.id ? getAllInProgressExams(activeProfile.id) : [],
      ]);
      setChapters(ch);
      setInProgress(ip);
      setLoading(false);
    }
    load();
  }, [activeProfile]);

  const startExam = (chapterSlug?: string) => {
    const params = new URLSearchParams({ mode });
    if (chapterSlug) params.set("chapter", chapterSlug);
    router.push(`/exam/play?${params.toString()}`);
  };

  const resumeExam = (exam: InProgressExam) => {
    const params = new URLSearchParams({ mode: exam.mode, resume: "1" });
    if (exam.chapterSlug) params.set("chapter", exam.chapterSlug);
    router.push(`/exam/play?${params.toString()}`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Full exam — go straight or show resume option
  if (mode === "full") {
    const existing = inProgress.find((e) => e.mode === "full");
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 space-y-6">
        <h1 className="text-2xl font-bold text-white">Full Exam</h1>
        <p className="text-gray-400">
          All 97 questions from the beta bank. Timed at ~124 minutes (proportional).
        </p>
        {existing && (
          <Card className="border-amber-500/30">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-amber-400 font-medium">Exam in progress</p>
                  <p className="text-sm text-gray-400">
                    {Object.keys(existing.answers).length} of {existing.questionIds.length} answered
                  </p>
                </div>
                <Button onClick={() => resumeExam(existing)}>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Resume
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
        <Button size="lg" onClick={() => startExam()} className="w-full">
          <Play className="h-5 w-5 mr-2" />
          {existing ? "Start New Exam" : "Start Full Exam"}
        </Button>
      </div>
    );
  }

  // Chapter or Learning mode — pick a chapter
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">
          {mode === "chapter" ? "Chapter Mode" : "Learning Mode"}
        </h1>
        <p className="text-gray-400 mt-1">
          {mode === "chapter"
            ? "All questions from a chapter, timed per question."
            : "10 questions, untimed. See explanations after each answer."}
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {chapters.map((ch) => {
          const existing = inProgress.find(
            (e) => e.mode === mode && e.chapterSlug === ch.slug
          );
          return (
            <Card key={ch.slug} className="hover:border-gray-600 transition-colors">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{ch.name}</CardTitle>
                  <Badge variant="secondary">{ch.questionCount}q</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {existing && (
                  <button
                    onClick={() => resumeExam(existing)}
                    className="w-full flex items-center justify-between p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-sm"
                  >
                    <span className="text-amber-400">
                      Resume ({Object.keys(existing.answers).length}/{existing.questionIds.length})
                    </span>
                    <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
                  </button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => startExam(ch.slug)}
                >
                  <BookOpen className="h-3.5 w-3.5 mr-1.5" />
                  {existing ? "Start New" : "Start"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default function ExamPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ExamPageInner />
    </Suspense>
  );
}
