import AdminShell from "@/components/admin/AdminShell";
import { requireAdminPage } from "@/lib/auth/guard";

/** Every page in this group needs a fully authenticated (MFA-complete) admin session. */
export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdminPage();
  return <AdminShell session={session}>{children}</AdminShell>;
}
