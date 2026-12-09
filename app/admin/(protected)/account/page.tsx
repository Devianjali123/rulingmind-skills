import type { Metadata } from "next";
import { ChangePasswordForm, MfaSettings } from "@/components/admin/AccountForms";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/guard";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const session = await requireAdminPage();
  return (
    <>
      <PageHeader title="My account" description={`${session.user.name} · ${session.user.email} · ${[...session.permissions].length} permissions`} />
      <div className="space-y-6">
        <MfaSettings enabled={session.user.mfaEnabled} />
        <ChangePasswordForm />
      </div>
    </>
  );
}
