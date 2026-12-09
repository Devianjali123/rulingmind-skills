import { handle, intParam } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { exportPersonalData } from "@/services/privacy";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/admin/privacy-requests/{id}/export — JSON copy of personal data for an access request. */
export const GET = handle<Ctx>(async (req, { params }) => {
  const session = await requireAdminApi(req, "privacy.manage");
  const id = intParam((await params).id);
  const data = await exportPersonalData(id, session);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="personal-data-request-${id}.json"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
