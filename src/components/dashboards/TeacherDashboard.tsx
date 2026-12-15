import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ClipboardCheck, GraduationCap, Layers, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/AppShell";
import { StatCard } from "@/components/common/StatCard";
import { ErrorState, LoadingState } from "@/components/common/states";
import {
  AnalyticsFilters,
  BarPair,
  BarSingle,
  ChartCard,
  LineTrend,
} from "@/components/dashboards/charts";
import { getAnalytics } from "@/lib/analytics.functions";
import type { TeacherAnalytics } from "@/lib/analytics.functions";
import { useAuth } from "@/lib/auth";

export function TeacherDashboard() {
  const { user } = useAuth();
  const [days, setDays] = useState(90);
  const [subject, setSubject] = useState("all");
  const fetchAnalytics = useServerFn(getAnalytics);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["analytics", "teacher", days, subject],
    queryFn: () => fetchAnalytics({ data: { days, subject } }),
  });

  const analytics = data as TeacherAnalytics | undefined;

  return (
    <>
      <PageHeader
        title="Teaching overview"
        description={`${user?.institution ?? "Your institution"} — grading queue and class activity.`}
      />
      <div className="mb-6">
        <AnalyticsFilters
          days={days}
          onDays={setDays}
          subject={subject}
          onSubject={setSubject}
          subjects={analytics?.subjects ?? []}
        />
      </div>

      {isLoading ? (
        <LoadingState label="Crunching class numbers…" />
      ) : isError || !analytics ? (
        <ErrorState
          description={error instanceof Error ? error.message : "Could not load analytics."}
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Assignments"
              value={String(analytics.kpis.assignments)}
              hint={`${analytics.kpis.published} published`}
              icon={Layers}
            />
            <StatCard
              label="Submissions"
              value={String(analytics.kpis.submissions)}
              hint={`${analytics.kpis.late} late`}
              icon={Users}
            />
            <StatCard
              label="To grade"
              value={String(analytics.kpis.pendingGrading)}
              hint={
                analytics.kpis.submissionRate === null
                  ? "Submission rate n/a"
                  : `${analytics.kpis.submissionRate}% submission rate`
              }
              icon={ClipboardCheck}
            />
            <StatCard
              label="Class average"
              value={analytics.kpis.classAverage === null ? "—" : `${analytics.kpis.classAverage}%`}
              hint={`${analytics.kpis.students} students`}
              icon={GraduationCap}
            />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <ChartCard title="Submissions per assignment" description="Total versus late hand-ins">
              <BarPair data={analytics.perAssignment} aName="Submissions" bName="Late" />
            </ChartCard>
            <ChartCard title="Grade distribution" description="Graded submissions by score band">
              <BarSingle data={analytics.gradeDistribution} name="Submissions" />
            </ChartCard>
          </div>

          <div className="mt-4">
            <ChartCard title="Daily submission activity" description="Hand-ins received over time">
              <LineTrend data={analytics.activity} name="Submissions" />
            </ChartCard>
          </div>
        </>
      )}
    </>
  );
}
