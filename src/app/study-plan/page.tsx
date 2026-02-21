"use client";

import { useState, useEffect } from "react";
import { useProfile } from "@/lib/profile-context";
import { generateStudyPlan, type StudyPlanItem } from "@/lib/adaptive";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Target, RefreshCw, BookOpen } from "lucide-react";

export default function StudyPlanPage() {
  const { activeProfile } = useProfile();
  const [plans, setPlans] = useState<StudyPlanItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadPlan = async () => {
    if (!activeProfile?.id) return;
    setLoading(true);
    const items = await generateStudyPlan(activeProfile.id);
    setPlans(items);
    setLoading(false);
  };

  useEffect(() => {
    loadPlan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfile]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const priorityColors: Record<number, string> = {
    1: "text-red-400",
    2: "text-orange-400",
    3: "text-amber-400",
    4: "text-yellow-400",
    5: "text-emerald-400",
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Study Plan</h1>
          <p className="text-gray-400 text-sm mt-1">
            Personalized recommendations based on your weakness areas.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadPlan}>
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          Refresh
        </Button>
      </div>

      {plans.length === 0 ? (
        <Card>
          <CardContent className="pt-8 pb-8 text-center space-y-4">
            <Target className="h-12 w-12 text-gray-600 mx-auto" />
            <p className="text-gray-400">
              No study recommendations yet. Complete some exams first and your
              weakness areas will be tracked automatically.
            </p>
            <Link href="/exam">
              <Button>Start an Exam</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {plans.map((plan) => (
            <Card key={`${plan.chapterSlug}-${plan.focusArea}-${plan.questionType}`}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className={`text-lg font-bold ${priorityColors[plan.priority] || "text-gray-400"}`}>
                      #{plan.priority}
                    </span>
                    <CardTitle className="text-base">{plan.chapterSlug}</CardTitle>
                  </div>
                  <Badge
                    variant={
                      plan.weaknessScore > 0.7
                        ? "destructive"
                        : plan.weaknessScore > 0.4
                        ? "warning"
                        : "secondary"
                    }
                  >
                    Score: {plan.weaknessScore.toFixed(2)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline">{plan.domain}</Badge>
                  <Badge variant="outline">{plan.focusArea}</Badge>
                  <Badge variant="outline">{plan.questionType}</Badge>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-gray-400">
                    <span>Accuracy</span>
                    <span>{plan.accuracyPct.toFixed(0)}% ({plan.totalSeen} questions)</span>
                  </div>
                  <Progress value={plan.accuracyPct} />
                </div>

                <p className="text-xs text-gray-500">{plan.reason}</p>

                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>Session size: {plan.sessionSize}q</span>
                  <span>Review every {plan.repetitionDays} day(s)</span>
                </div>

                <Link href={`/exam?mode=learning&chapter=${plan.chapterSlug}`}>
                  <Button variant="outline" size="sm" className="w-full mt-2">
                    <BookOpen className="h-3.5 w-3.5 mr-1.5" />
                    Practice This Area
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
