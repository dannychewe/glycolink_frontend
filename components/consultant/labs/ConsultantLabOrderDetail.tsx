"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@apollo/client";
import { AlertCircle, CheckCircle, FlaskConical } from "lucide-react";
import {
  ACKNOWLEDGE_CRITICAL_RESULT_FLAG_MUTATION,
  CLOSE_LAB_ORDER_MUTATION,
  LAB_ORDER_DETAIL_QUERY,
  REVIEW_LAB_RESULTS_MUTATION,
} from "@/lib/consultant/labs-graphql";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DetailModal } from "@/components/ui/detail-modal";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { getGraphQLErrorMessage } from "@/features/auth/auth-context";

type CriticalFlag = { id: string; severity: string; notifiedProviderAt: string | null; acknowledgedAt: string | null; acknowledgedByUserId: string | null };
type LabResult = { id: string; valueText: string | null; valueNumeric: number | null; unit: string | null; referenceRange: string | null; flag: string | null; resultedAt: string; attachments: { id: string; originalName: string; fileUrl: string }[]; criticalFlags: CriticalFlag[] };
type LabTest = { id: string; testName: string; priority: string; results: LabResult[] };
type LabOrder = { id: string; status: string; orderedAt: string; patientId: string; patientName: string; encounterId: string; tests: LabTest[]; reviewNotes: { id: string; note: string; createdAt: string; providerId: string }[] };
type AlertState = { type: "success" | "error"; message: string } | null;

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-ZM", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

function formatValue(result: LabResult) {
  if (result.valueNumeric != null) return `${result.valueNumeric}${result.unit ? ` ${result.unit}` : ""}`;
  return result.valueText || "—";
}

function badgeVariant(flag: string | null): "danger" | "warning" | "success" | "secondary" {
  const value = (flag ?? "").toUpperCase();
  if (["CRITICAL", "PANIC"].includes(value)) return "danger";
  if (["HIGH", "LOW", "ABNORMAL"].includes(value)) return "warning";
  if (value === "NORMAL") return "success";
  return "secondary";
}

export function ConsultantLabOrderDetail({ labOrderId }: { labOrderId: string }) {
  const router = useRouter();
  const [showReview, setShowReview] = useState(false);
  const [reviewNotes, setReviewNotes] = useState("");
  const [alert, setAlert] = useState<AlertState>(null);
  const { data, loading, error, refetch } = useQuery<{ labOrderDetail: LabOrder }>(LAB_ORDER_DETAIL_QUERY, {
    variables: { labOrderId }, fetchPolicy: "network-only",
  });
  const [reviewResults, { loading: reviewing }] = useMutation(REVIEW_LAB_RESULTS_MUTATION);
  const [closeOrder, { loading: closing }] = useMutation(CLOSE_LAB_ORDER_MUTATION);
  const [acknowledgeFlag, { loading: acknowledging }] = useMutation(ACKNOWLEDGE_CRITICAL_RESULT_FLAG_MUTATION);
  const order = data?.labOrderDetail;

  async function handleReview(event: FormEvent) {
    event.preventDefault();
    setAlert(null);
    try {
      await reviewResults({ variables: { labOrderId, notes: reviewNotes.trim() } });
      setShowReview(false);
      setReviewNotes("");
      await refetch();
      setAlert({ type: "success", message: "Lab results reviewed and notes saved." });
    } catch (mutationError) {
      setAlert({ type: "error", message: getGraphQLErrorMessage(mutationError, "Could not save the lab review.") });
    }
  }

  async function handleAcknowledge(flagId: string) {
    setAlert(null);
    try {
      await acknowledgeFlag({ variables: { flagId } });
      await refetch();
    } catch (mutationError) {
      setAlert({ type: "error", message: getGraphQLErrorMessage(mutationError, "Could not acknowledge the critical result.") });
    }
  }

  async function handleClose() {
    setAlert(null);
    try {
      await closeOrder({ variables: { labOrderId } });
      router.push("/consultant/labs");
    } catch (mutationError) {
      setAlert({ type: "error", message: getGraphQLErrorMessage(mutationError, "Could not close the lab order.") });
    }
  }

  if (loading && !order) return <div className="space-y-3"><div className="h-10 w-64 animate-pulse rounded bg-border/40" /><div className="h-56 animate-pulse rounded-lg bg-border/40" /></div>;
  if (error || !order) return <div className="space-y-4"><Button href="/consultant/labs" variant="secondary">Back to lab reviews</Button><div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger"><span>{getGraphQLErrorMessage(error, "Could not load this lab order.")}</span><Button type="button" size="sm" variant="secondary" onClick={() => void refetch()}>Retry</Button></div></div>;

  const status = order.status.toUpperCase();
  const canReview = status === "RESULT_UPLOADED";
  const canClose = status === "REVIEWED";

  return (
    <div className="space-y-5">
      <PageHeader
        title={order.patientName || `Patient ${order.patientId.slice(0, 8)}`}
        description={`Ordered ${formatDate(order.orderedAt)}`}
        breadcrumbs={[{ label: "Lab reviews", href: "/consultant/labs" }, { label: "Order details" }]}
        actions={(
          <>
          <Badge variant={status === "REVIEWED" ? "success" : status === "CLOSED" ? "secondary" : "warning"}>{status.replace(/_/g, " ")}</Badge>
          <Button href={`/consultant/consultations/${order.encounterId}`} variant="secondary" size="sm">View encounter</Button>
          {canReview ? <Button type="button" size="sm" onClick={() => setShowReview(true)}>Review results</Button> : null}
          {canClose ? <Button type="button" size="sm" variant="secondary" disabled={closing} onClick={() => void handleClose()}>{closing ? "Closing…" : "Close order"}</Button> : null}
          </>
        )}
      />

      {alert ? <div role={alert.type === "error" ? "alert" : "status"} className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm ${alert.type === "error" ? "border-danger/20 bg-danger/5 text-danger" : "border-success/20 bg-success/5 text-success"}`}>{alert.type === "error" ? <AlertCircle className="size-4" /> : <CheckCircle className="size-4" />}{alert.message}</div> : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-text">Ordered tests</h2>
        {order.tests.map((test) => (
          <article key={test.id} className="rounded-2xl bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-text">{test.testName}</h3>
              <Badge variant="secondary">{test.priority}</Badge>
            </div>
            {test.results.length === 0 ? <p className="mt-3 text-sm text-muted">No result recorded.</p> : (
              <div className="mt-3 space-y-3">
                {test.results.map((result) => (
                  <div key={result.id} className="rounded-xl bg-background p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-xl font-semibold text-text">{formatValue(result)}</p>
                      {result.flag ? <Badge variant={badgeVariant(result.flag)}>{result.flag}</Badge> : null}
                    </div>
                    {result.referenceRange ? <p className="mt-1 text-xs text-muted">Reference range: {result.referenceRange}</p> : null}
                    <p className="mt-1 text-xs text-muted">Resulted {formatDate(result.resultedAt)}</p>
                    {result.attachments.map((attachment) => <a key={attachment.id} href={attachment.fileUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block text-sm text-primary underline">Open report: {attachment.originalName}</a>)}
                    {result.criticalFlags.map((flag) => (
                      <div key={flag.id} className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-danger/5 px-3 py-2">
                        <div><p className="text-sm font-semibold text-danger">Critical result · {flag.severity}</p><p className="text-xs text-muted">{flag.acknowledgedAt ? `Acknowledged ${formatDate(flag.acknowledgedAt)}` : "Requires acknowledgement"}</p></div>
                        {!flag.acknowledgedAt ? <Button type="button" size="sm" variant="secondary" disabled={acknowledging} onClick={() => void handleAcknowledge(flag.id)}>Acknowledge</Button> : null}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </article>
        ))}
        {order.tests.length === 0 ? <div className="flex items-center gap-2 rounded-xl bg-white p-6 text-sm text-muted"><FlaskConical className="size-4" />No tests on this order.</div> : null}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-text">Review history</h2>
        {order.reviewNotes.length ? order.reviewNotes.map((note) => <article key={note.id} className="rounded-xl bg-white p-4"><p className="whitespace-pre-wrap text-sm text-text">{note.note}</p><p className="mt-2 text-xs text-muted">{formatDate(note.createdAt)}</p></article>) : <p className="rounded-xl bg-white p-4 text-sm text-muted">No review notes yet.</p>}
      </section>

      {showReview ? <DetailModal title="Review lab results" subtitle="Add a clinical review note before closing the order." onClose={() => setShowReview(false)} className="sm:max-w-xl"><form onSubmit={(event) => void handleReview(event)} className="space-y-4"><div className="space-y-2"><Label htmlFor="lab-review-notes">Clinical review notes</Label><Textarea id="lab-review-notes" value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} required rows={5} placeholder="Summarise findings and follow-up actions." /></div><div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setShowReview(false)}>Cancel</Button><Button type="submit" disabled={reviewing || !reviewNotes.trim()}>{reviewing ? "Saving…" : "Save review"}</Button></div></form></DetailModal> : null}
    </div>
  );
}
