import { createFileRoute } from "@tanstack/react-router";
import { StudentDashboard } from "@/components/dashboards/StudentDashboard";
import { TeacherDashboard } from "@/components/dashboards/TeacherDashboard";
import { AdminDashboard } from "@/components/dashboards/AdminDashboard";
import { useAuth } from "@/lib/auth";
import { LoadingState } from "@/components/common/states";

export const Route = createFileRoute("/app/")({
  head: () => ({
    meta: [
      { title: "Dashboard | Submi-Track" },
      { name: "description", content: "Role-based academic workspace overview for students, teachers and administrators." },
      { property: "og:title", content: "Dashboard | Submi-Track" },
      { property: "og:description", content: "Role-based academic workspace overview." },
    ],
  }),
  component: DashboardRoute,
});

function DashboardRoute() {
  const { user } = useAuth();
  if (!user) return <LoadingState />;
  if (user.role === "teacher") return <TeacherDashboard />;
  if (user.role === "admin") return <AdminDashboard />;
  return <StudentDashboard />;
}
