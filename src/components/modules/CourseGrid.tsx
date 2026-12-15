import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getCourses } from "@/lib/workspace.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";

export function CourseGrid() {
  const fetchCourses = useServerFn(getCourses);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["courses"],
    queryFn: () => fetchCourses(),
  });

  if (isLoading) return <LoadingState label="Loading courses…" />;
  if (isError || !data)
    return <ErrorState description="Could not load courses." onRetry={() => void refetch()} />;
  if (data.length === 0)
    return (
      <EmptyState
        
        title="No courses yet"
        description="Courses appear here once assignments are published for a subject."
      />
    );

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {data.map((c) => (
        <Card key={c.subject} className="shadow-soft transition-shadow hover:shadow-panel">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="secondary">{c.active} active</Badge>
              <span className="text-xs text-muted-foreground">{c.submissions} submissions</span>
            </div>
            <CardTitle className="pt-2 text-lg">{c.subject}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-muted-foreground">
            <p>{c.assignments} assignments</p>
            <p>
              Next deadline:{" "}
              {c.nextDeadline ? new Date(c.nextDeadline).toLocaleDateString() : "none"}
            </p>
            <p>Average grade: {c.average === null ? "—" : `${c.average}%`}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
