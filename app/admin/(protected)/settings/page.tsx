import type { Metadata } from "next";
import Link from "next/link";
import SettingsForm, { RetentionRunner } from "@/components/admin/SettingsForm";
import { PageHeader } from "@/components/admin/ui";
import { can, requireAdminPage } from "@/lib/auth/guard";
import { isEmailConfigured } from "@/lib/email";
import { SETTINGS_GROUP_PERMISSION, getAllSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Settings" };

const ORDER = ["contact", "legal", "links", "social", "layout", "seo", "privacy", "retention", "integrations"];

export default async function SettingsPage() {
  const session = await requireAdminPage(["settings.content", "settings.manage"]);
  const rows = await getAllSettings();
  const groups = ORDER.filter((g) => rows.some((r) => r.group_name === g));
  return (
    <>
      <PageHeader
        title="Site settings"
        description={
          <>
            Contact details, legal information, links and policies used across the website. Empty values are simply not shown. Menu items are managed in{" "}
            <Link href="/admin/navigation" className="underline">
              Navigation
            </Link>
            .
          </>
        }
      />
      {!isEmailConfigured() && (
        <p className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Outgoing email (SMTP) is not configured, so enquiry notifications and password-reset emails are not sent. Set the SMTP_* variables on the server.
        </p>
      )}
      <div className="space-y-6">
        {groups.map((g) => (
          <SettingsForm
            key={g}
            group={g}
            editable={can(session, SETTINGS_GROUP_PERMISSION[g] ?? "settings.manage")}
            settings={rows
              .filter((r) => r.group_name === g)
              .map((r) => ({ key: r.setting_key, value: r.setting_value ?? "", type: r.value_type, label: r.label, description: r.description }))}
          />
        ))}
        {can(session, "maintenance.run") && <RetentionRunner />}
      </div>
    </>
  );
}
