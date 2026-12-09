import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import PageEditor from "@/components/admin/editors/PageEditor";
import { editorProps } from "@/components/admin/editors/meta";
import { requireAdminPage } from "@/lib/auth/guard";
import { listActiveAdmins } from "@/services/admin-users";
import { listMediaOptions } from "@/services/media";
import { hasSiteChromeSchema } from "@/services/schema-features";

export const metadata: Metadata = { title: "New page" };

export default async function NewPagePage() {
  const session = await requireAdminPage("content.edit");
  const { meta } = editorProps(null, session);
  const [media, owners, extrasReady] = await Promise.all([listMediaOptions(), listActiveAdmins(), hasSiteChromeSchema()]);
  return (
    <>
      <PageHeader
        title="New page"
        back={{ href: "/admin/pages", label: "Pages" }}
        description="Creates a draft custom page at its own web address. Nothing is public until it is approved and published. Add it to the menu in Admin → Navigation."
      />
      <PageEditor
        meta={meta}
        initial={{ title: "", slug: "", sections: [] }}
        slug=""
        kind="custom"
        extrasReady={extrasReady}
        media={media.map((m) => ({ value: String(m.id), label: m.label }))}
        owners={owners.map((o) => ({ value: String(o.id), label: o.name }))}
      />
    </>
  );
}
