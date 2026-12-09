import "server-only";
import { listActiveAdmins } from "@/services/admin-users";
import { listCategories } from "@/services/categories";
import { listMediaOptions } from "@/services/media";
import { hasSiteChromeSchema } from "@/services/schema-features";

export async function courseEditorOptions() {
  const [cats, media, owners, orderReady] = await Promise.all([listCategories(), listMediaOptions(), listActiveAdmins(), hasSiteChromeSchema()]);
  return {
    orderReady,
    categories: cats.map((c) => ({ value: String(c.id), label: c.is_active ? c.name : `${c.name} (inactive)` })),
    media: media.map((m) => ({ value: String(m.id), label: m.label })),
    owners: owners.map((o) => ({ value: String(o.id), label: o.name })),
  };
}
