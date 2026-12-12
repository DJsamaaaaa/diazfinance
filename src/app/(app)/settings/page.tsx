import { requirePermission } from "@/lib/auth/dal";
import { getSettings } from "@/lib/data/settings";
import { todayLocal } from "@/lib/finance/dates";
import { PageHeader } from "@/components/common/page-header";
import { SettingsForm } from "@/components/settings/settings-form";

export const metadata = { title: "Settings · Diaz Finance" };

export default async function SettingsPage() {
  await requirePermission("settings:manage");
  const settings = await getSettings();
  return (
    <>
      <PageHeader title="Settings" description="Workspace name and the balance the family started with." />
      <SettingsForm settings={settings} today={todayLocal()} />
    </>
  );
}
