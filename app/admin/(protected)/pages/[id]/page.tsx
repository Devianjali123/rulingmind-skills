import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/admin/fields";
import { PageHeader } from "@/components/admin/ui";
import PageEditor from "@/components/admin/editors/PageEditor";
import { editorProps } from "@/components/admin/editors/meta";
import { requireAdminPage } from "@/lib/auth/guard";
import { queryOne } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { listActiveAdmins } from "@/services/admin-users";
import { getEntity, listEntityHistory } from "@/services/content-store";
import { listMediaOptions } from "@/services/media";
import { navigationLinksTo } from "@/services/navigation";
import { hasSiteChromeSchema } from "@/services/schema-features";

export const metadata: Metadata = { title: "Edit page" };

export default async function EditPagePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminPage("content.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const record = await getEntity("page", id);
  if (!record) notFound();
  const kindRow = await queryOne<{ page_kind: "system" | "custom" }>("SELECT page_kind FROM pages WHERE id = ?", [id]);
  const kind = kindRow?.page_kind ?? "system";
  const { meta, initial } = editorProps(record, session);
  const [media, owners, history, navLinked, extrasReady] = await Promise.all([
    listMediaOptions(),
    listActiveAdmins(),
    listEntityHistory("page", id),
    kind === "custom" && record.slug ? navigationLinksTo(`/${record.slug}`) : Promise.resolve(false),
    hasSiteChromeSchema(),
  ]);
  return (
    <>
      <PageHeader title={String(record.data.title)} back={{ href: "/admin/pages", label: "Pages" }} />
      <PageEditor
        key={record.updatedAt.toString()}
        meta={meta}
        initial={initial!}
        slug={record.slug ?? ""}
        kind={kind}
        navLinked={navLinked}
        extrasReady={extrasReady}
        media={media.map((m) => ({ value: String(m.id), label: m.label }))}
        owners={owners.map((o) => ({ value: String(o.id), label: o.name }))}
      />
      <div className="mt-6">
        <Card title="Publication history">
          {history.length === 0 ? (
            <p className="text-sm text-slate-500">No changes have been recorded for this page yet.</p>
          ) : (
            <ol className="divide-y divide-slate-100">
              {history.map((h) => (
                <li key={h.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                  <span>
                    <span className="font-medium text-slate-900">{h.admin_name ?? "System"}</span> — {h.summary}
                  </span>
                  <time className="text-xs text-slate-500">{formatDateTime(h.created_at)}</time>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </>
  );
}
