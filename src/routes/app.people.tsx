import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/AppShell";
import { PeopleTable } from "@/components/modules/PeopleTable";
import { RoleGate } from "@/components/auth/RoleGate";

export const Route = createFileRoute("/app/people")({
  head: () => ({
    meta: [
      { title: "People | Submi-Track" },
      { name: "description", content: "Directory of students, teachers and administrators in your institution." },
      { property: "og:title", content: "People | Submi-Track" },
      { property: "og:description", content: "Directory of students, teachers and administrators in your institution." },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="People" description="Directory of everyone in your institution." />
      <RoleGate allow={["teacher", "admin"]}>
        <PeopleTable />
      </RoleGate>
    </>
  );
}
