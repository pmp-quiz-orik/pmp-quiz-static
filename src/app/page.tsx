"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useProfile } from "@/lib/profile-context";
import { getAttempts, getAllInProgressExams } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BETA_QUESTION_COUNT } from "@/lib/types";
import {
  BookOpen,
  Target,
  Clock,
  TrendingUp,
  AlertTriangle,
  Play,
} from "lucide-react";

export default function HomePage() {
  const { activeProfile } = useProfile();
  const [stats, setStats] = useState({ attempts: 0, avgScore: 0, inProgress: 0 });

  useEffect(() => {
    if (!activeProfile?.id) return;
    async function load() {
      const attempts = await getAttempts(activeProfile!.id!);
      const inProgress = await getAllInProgressExams(activeProfile!.id!);
      const avgScore =
        attempts.length > 0
          ? attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length
          : 0;
      setStats({ attempts: attempts.length, avgScore, inProgress: inProgress.length });
    }
    load();
  }, [activeProfile]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 space-y-8">
      {/* Hero Section */}
      <section className="text-center space-y-4">
        <h1 className="text-4xl font-bold text-white">
          PMP Exam Simulator
        </h1>
        <p className="text-gray-400 text-lg max-w-2xl mx-auto">
          Practice with scenario-based questions aligned to PMBOK 8. Fully
          offline, privacy-first, no account needed.
        </p>

        {/* Beta Notice */}
        <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-2">
          <AlertTriangle className="h-4 w-4 text-amber-400" />
          <span className="text-amber-300 text-sm">
            Beta: {BETA_QUESTION_COUNT} questions available. Full 1,000-question
            bank coming soon.
          </span>
        </div>
      </section>

      {/* Quick Stats */}
      {activeProfile && stats.attempts > 0 && (
        <section className="grid grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-3xl font-bold text-white">{stats.attempts}</p>
              <p className="text-sm text-gray-400">Exams Taken</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-3xl font-bold text-white">
                {stats.avgScore.toFixed(1)}%
              </p>
              <p className="text-sm text-gray-400">Avg Score</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-3xl font-bold text-white">{stats.inProgress}</p>
              <p className="text-sm text-gray-400">In Progress</p>
            </CardContent>
          </Card>
        </section>
      )}

      {/* Exam Modes */}
      <section className="grid md:grid-cols-3 gap-6">
        <Card className="hover:border-indigo-500/50 transition-colors group">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-indigo-600/20">
                <Target className="h-5 w-5 text-indigo-400" />
              </div>
              <CardTitle className="text-lg">Full Exam</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-400">
              All {BETA_QUESTION_COUNT} questions, timed. Simulates the real PMP
              exam experience with proportional time allocation.
            </p>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Clock className="h-3.5 w-3.5" />
              <span>~124 min (proportional to {BETA_QUESTION_COUNT}q)</span>
            </div>
            <Link href="/exam?mode=full">
              <Button className="w-full group-hover:bg-indigo-500">
                <Play className="h-4 w-4 mr-2" />
                Start Full Exam
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="hover:border-emerald-500/50 transition-colors group">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-600/20">
                <BookOpen className="h-5 w-5 text-emerald-400" />
              </div>
              <CardTitle className="text-lg">Chapter Mode</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-400">
              Focus on a specific chapter. All questions from that chapter, timed
              per question.
            </p>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Clock className="h-3.5 w-3.5" />
              <span>6-11 questions per chapter</span>
            </div>
            <Link href="/exam?mode=chapter">
              <Button variant="outline" className="w-full group-hover:border-emerald-500/50">
                <BookOpen className="h-4 w-4 mr-2" />
                Choose Chapter
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="hover:border-purple-500/50 transition-colors group">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-600/20">
                <TrendingUp className="h-5 w-5 text-purple-400" />
              </div>
              <CardTitle className="text-lg">Learning Mode</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-400">
              10 questions, untimed. See explanations immediately after each
              answer. Best for studying.
            </p>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Clock className="h-3.5 w-3.5" />
              <span>Untimed, 10 questions</span>
            </div>
            <Link href="/exam?mode=learning">
              <Button variant="outline" className="w-full group-hover:border-purple-500/50">
                <TrendingUp className="h-4 w-4 mr-2" />
                Start Learning
              </Button>
            </Link>
          </CardContent>
        </Card>
      </section>

      {/* Features */}
      <section className="text-center space-y-3 pt-4 border-t border-gray-800">
        <div className="flex flex-wrap justify-center gap-3">
          <Badge variant="secondary">100% Offline</Badge>
          <Badge variant="secondary">No Account Needed</Badge>
          <Badge variant="secondary">Adaptive Learning</Badge>
          <Badge variant="secondary">PMBOK 8 Aligned</Badge>
          <Badge variant="secondary">Open Source</Badge>
        </div>
        <p className="text-xs text-gray-600">
          All data stored locally in your browser. Nothing is sent to any server.
        </p>
      </section>
    </div>
  );
}
