"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useProfile } from "@/lib/profile-context";
import { getAttempts } from "@/lib/db";
import type { AttemptRecord } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatTime } from "@/lib/utils";
import { Clock, CheckCircle, XCircle, ChevronRight } from "lucide-react";

export default function HistoryPage() {
  const { activeProfile } = useProfile();
  const router = useRouter();
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeProfile?.id) return;
    async function load() {
      const data = await getAttempts(activeProfile!.id!);
      setAttempts(data);
      setLoading(false);
    }
    load();
  }, [activeProfile]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const modeLabels: Record<string, string> = {
    full: "Full Exam",
    chapter: "Chapter Mode",
    learning: "Learning Mode",
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Exam History</h1>
        <p className="text-gray-400 text-sm mt-1">
          Profile: {activeProfile?.name} | {attempts.length} attempts
        </p>
      </div>

      {attempts.length === 0 ? (
        <Card>
          <CardContent className="pt-8 pb-8 text-center">
            <p className="text-gray-400">No exam attempts yet. Start your first exam!</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {attempts.map((attempt) => {
            const passed = attempt.score >= 60;
            const date = new Date(attempt.completedAt);
            return (
              <button
                key={attempt.id}
                onClick={() => router.push(`/results?id=${attempt.id}`)}
                className="w-full text-left"
              >
                <Card className="hover:border-gray-600 transition-colors">
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className={`text-2xl font-bold ${passed ? "text-emerald-400" : "text-red-400"}`}>
                          {attempt.score.toFixed(0)}%
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-white font-medium">
                              {modeLabels[attempt.mode] || attempt.mode}
                            </span>
                            {attempt.chapterSlug && (
                              <Badge variant="secondary" className="text-[10px]">
                                {attempt.chapterSlug}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                            <span className="flex items-center gap-1">
                              <CheckCircle className="h-3 w-3 text-emerald-500" />
                              {attempt.totalCorrect}/{attempt.questionCount}
                            </span>
                            {attempt.timeSpent > 0 && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {formatTime(attempt.timeSpent)}
                              </span>
                            )}
                            <span>{date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 text-gray-600" />
                    </div>
                  </CardContent>
                </Card>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
