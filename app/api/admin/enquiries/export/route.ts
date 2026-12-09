import { handle } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/guard";
import { toCsv } from "@/lib/csv";
import { exportEnquiries } from "@/services/enquiries";

/**
 * GET /api/admin/enquiries/export?type=&status=&from=&to= — CSV download.
 * Requires enquiries.export; every export is written to the activity log.
 * Formula-injection safe; never cached.
 */
export const GET = handle(async (req) => {
  const session = await requireAdminApi(req, "enquiries.export");
  const sp = new URL(req.url).searchParams;
  const rows = await exportEnquiries(session, {
    type: sp.get("type") ?? undefined,
    status: sp.get("status") ?? undefined,
    assigned: sp.get("assigned") ?? undefined,
    q: sp.get("q") ?? undefined,
    from: sp.get("from") ?? undefined,
    to: sp.get("to") ?? undefined,
    followUp: sp.get("followUp") ?? undefined,
  });
  const headers = ["Reference", "Type", "Status", "Received (UTC)", "Name", "Email", "Phone", "Organisation", "Course", "Message", "Details", "Assigned to", "Follow-up date", "Marketing consent"];
  const csv = toCsv(
    headers,
    rows.map((r) => [r.reference, r.enquiry_type, r.status, r.created_at, r.name, r.email, r.phone, r.organisation, r.course, r.message, r.details, r.assigned_to, r.follow_up_at, r.marketing_consent ? "yes" : "no"])
  );
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="enquiries-${stamp}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
