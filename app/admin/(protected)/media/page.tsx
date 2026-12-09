import type { Metadata } from "next";
import MediaLibrary from "@/components/admin/MediaLibrary";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/lib/auth/guard";
import { formatDate } from "@/lib/format";
import { listMedia } from "@/services/media";

export const metadata: Metadata = { title: "Media" };

export default async function MediaPage() {
  await requireAdminPage("media.manage");
  const items = (await listMedia()).map(({ created_at, ...m }) => ({ ...m, created: formatDate(created_at) }));
  return (
    <>
      <PageHeader title="Media library" description="Images for courses, insights and pages. Files are checked by content, renamed randomly and served with restrictive headers." />
      <MediaLibrary items={items} />
    </>
  );
}
