import "server-only";
import { listActiveAdmins } from "@/services/admin-users";
import { listEntities } from "@/services/content-store";
import { listMediaOptions } from "@/services/media";

export async function articleEditorOptions() {
  const [media, courses, owners] = await Promise.all([listMediaOptions(), listEntities("course", { pageSize: 500 }), listActiveAdmins()]);
  return {
    media: media.map((m) => ({ value: String(m.id), label: m.label })),
    courses: courses.items.filter((c) => c.status !== "archived").map((c) => ({ value: String(c.id), label: c.title })),
    owners: owners.map((o) => ({ value: String(o.id), label: o.name })),
  };
}
