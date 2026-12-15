import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/AppShell";
import { RoleGate } from "@/components/auth/RoleGate";
import { AdminControlCenter } from "@/components/admin/AdminControlCenter";

export const Route = createFileRoute("/app/institution")({
  head: () => ({
    meta: [
      { title: "Admin Control Center | Submi-Track" },
      { name: "description", content: "Manage users, roles, content, reports and audit logs in Submi-Track." },
      { property: "og:title", content: "Admin Control Center | Submi-Track" },
      { property: "og:description", content: "Manage users, roles, content, reports and audit logs in Submi-Track." },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Admin control center" description="Users, roles, content moderation, reports and audit trail." />
      <RoleGate allow={["admin"]}>
        <AdminControlCenter />
      </RoleGate>
    </>
  );
}
