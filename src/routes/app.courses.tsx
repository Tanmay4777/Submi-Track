import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/AppShell";
import { CourseGrid } from "@/components/modules/CourseGrid";

export const Route = createFileRoute("/app/courses")({
  head: () => ({
    meta: [
      { title: "Courses | Submi-Track" },
      { name: "description", content: "Browse and manage the courses connected to your Submi-Track workspace." },
      { property: "og:title", content: "Courses | Submi-Track" },
      { property: "og:description", content: "Browse and manage the courses connected to your Submi-Track workspace." },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Courses" description="Every course connected to your workspace." />
      <CourseGrid />
    </>
  );
}
