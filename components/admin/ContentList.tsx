import Link from "next/link";
import Pagination from "@/components/ui/Pagination";
import { ContentStatus, FilterBar, FilterInput, FilterSelect, PageHeader, Table, Td, sp } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/format";
import { CONTENT_STATUSES, toOptions } from "@/lib/validation/options";
import { listEntities, type EntityType } from "@/services/content-store";

const PAGE_SIZE = 20;

/** Shared server-rendered list for courses, insights and pages. */
export default async function ContentList({
  type,
  title,
  description,
  basePath,
  searchParams,
  canCreate,
  publicPath,
}: {
  type: EntityType;
  title: string;
  description: string;
  basePath: string;
  searchParams: Record<string, string | string[] | undefined>;
  canCreate: boolean;
  publicPath?: (slug: string) => string;
}) {
  const q = sp(searchParams.q);
  const status = sp(searchParams.status);
  const page = Math.max(1, Number(sp(searchParams.page)) || 1);
  const { items, total } = await listEntities(type, { q, status, page, pageSize: PAGE_SIZE });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={
          canCreate && (
            <Link href={`${basePath}/new`} className="inline-flex h-9 items-center rounded-md bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-700">
              + New
            </Link>
          )
        }
      />
      <FilterBar action={basePath} resetHref={basePath}>
        <FilterInput name="q" label="Search title" value={q} />
        <FilterSelect name="status" label="Status" value={status} options={toOptions(CONTENT_STATUSES)} />
      </FilterBar>
      <p className="mb-2 text-sm text-slate-600" aria-live="polite">
        {total} {total === 1 ? "item" : "items"}
      </p>
      <Table head={["Title", "Status", "Updated", "Actions"]} empty={!items.length}>
        {items.map((i) => (
          // The title link is stretched over the whole row, so clicking anywhere on the row opens the editor.
          <tr key={i.id} className="relative cursor-pointer transition-colors hover:bg-navy-50/60 focus-within:bg-navy-50/60">
            <Td>
              <Link href={`${basePath}/${i.id}`} className="font-semibold text-navy-900 after:absolute after:inset-0 hover:underline focus-visible:outline-none">
                {i.title}
              </Link>
              {i.slug && <span className="block text-xs text-slate-500">/{i.slug}</span>}
            </Td>
            <Td>
              <span className="flex flex-wrap items-center gap-2">
                <ContentStatus status={i.status} />
                {Number(i.pending_revisions) > 0 && <span className="text-xs font-medium text-amber-800">Changes awaiting approval</span>}
                {i.status === "scheduled" && i.publish_at && <span className="text-xs text-slate-500">from {formatDateTime(i.publish_at)}</span>}
              </span>
            </Td>
            <Td className="whitespace-nowrap text-slate-600">{formatDateTime(i.updated_at)}</Td>
            <Td className="whitespace-nowrap text-right">
              <span className="relative z-10 inline-flex items-center gap-3">
                {publicPath && i.slug && (i.status === "published" || i.status === "scheduled") && (
                  <Link href={publicPath(i.slug)} target="_blank" className="text-sm text-navy-800 underline">
                    View ↗<span className="sr-only"> {i.title} on the website (opens in a new tab)</span>
                  </Link>
                )}
                <Link
                  href={`${basePath}/${i.id}`}
                  className="inline-flex h-8 items-center rounded-md border border-navy-900 bg-white px-3 text-sm font-semibold text-navy-900 hover:bg-navy-900 hover:text-white"
                >
                  Edit<span className="sr-only"> {i.title}</span>
                </Link>
              </span>
            </Td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} pageCount={pageCount} basePath={basePath} params={{ q, status }} />
    </>
  );
}
