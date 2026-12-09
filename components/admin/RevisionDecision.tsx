"use client";

import { useState } from "react";
import { AdminButton, FormMessage } from "@/components/admin/fields";
import { useAdminApi } from "@/hooks/useAdminApi";

export default function RevisionDecision({ revisionId }: { revisionId: number }) {
  const { call, pending } = useAdminApi();
  const [rejecting, setRejecting] = useState(false);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approve" | "reject") {
    setError(null);
    const res = await call("POST", `/api/admin/revisions/${revisionId}`, { decision, comment: comment.trim() || undefined });
    if (!res.ok) setError(res.message);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <AdminButton variant="gold" disabled={pending} onClick={() => decide("approve")}>
          Approve &amp; apply to live
        </AdminButton>
        <AdminButton variant="secondary" disabled={pending} aria-expanded={rejecting} onClick={() => setRejecting(!rejecting)}>
          Reject
        </AdminButton>
      </div>
      {rejecting && (
        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-800">
            Reason (required, shared with the editor)
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} maxLength={1000} className="admin-input mt-1" />
          </label>
          <AdminButton variant="danger" disabled={pending || !comment.trim()} onClick={() => decide("reject")}>
            Confirm rejection
          </AdminButton>
        </div>
      )}
      {error && <FormMessage kind="error">{error}</FormMessage>}
    </div>
  );
}
