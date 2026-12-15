import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/AppShell";
import { SettingsPanel } from "@/components/modules/SettingsPanel";

export const Route = createFileRoute("/app/settings")({
  head: () => ({
    meta: [
      { title: "Settings | Submi-Track" },
      { name: "description", content: "Manage your Submi-Track profile, notifications and workspace preferences." },
      { property: "og:title", content: "Settings | Submi-Track" },
      { property: "og:description", content: "Manage your Submi-Track profile, notifications and workspace preferences." },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Settings" description="Profile and workspace preferences." />
      <SettingsPanel />
    </>
  );
}
