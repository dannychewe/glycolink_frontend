"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Calendar, Clock, CheckCircle, AlertCircle, ChevronLeft, ChevronRight, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DetailModal } from "@/components/ui/detail-modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CANCEL_APPOINTMENT_MUTATION,
  CONSULTANT_APPOINTMENTS_PAGE_QUERY,
  RESCHEDULE_APPOINTMENT_MUTATION,
} from "@/lib/bookings/graphql";
import { getGraphQLErrorMessage } from "@/features/auth/auth-context";
import { cn } from "@/lib/utils/cn";
import { canJoinVideoConsultation } from "@/lib/video-consultation-graphql";
import { RECORD_APPOINTMENT_CASH_PAYMENT_MUTATION } from "@/lib/payments/graphql";

// ─── Types ───────────────────────────────────────────────

type Appointment = {
  id: string;
  patientName: string | null;
  patientId: string;
  providerId: string;
  providerName: string | null;
  organizationId: string | null;
  consultationType: string | null;
  source: string | null;
  startsAt: string;
  endsAt: string | null;
  status: string;
  cancelReason: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
  rescheduledFromAppointmentId: string | null;
};

type AlertState = { type: "success" | "error"; message: string } | null;
type Tab = "TODAY" | "UPCOMING" | "HISTORY";

// ─── Helpers ─────────────────────────────────────────────

function normalizeStatus(status: string) {
  return status.trim().toUpperCase();
}

function formatDateTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-ZM", { timeZone: "Africa/Lusaka", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function formatStatus(status: string) {
  const n = normalizeStatus(status);
  if (n === "AWAITING_PAYMENT") return "Awaiting Payment";
  if (n === "IN_PROGRESS") return "In Progress";
  if (n === "CHECKED_IN") return "Checked In";
  if (n === "NO_SHOW") return "No Show";
  return n.charAt(0) + n.slice(1).toLowerCase();
}

function getStatusVariant(status: string) {
  const n = normalizeStatus(status);
  if (n === "IN_PROGRESS" || n === "CHECKED_IN") return "primary" as const;
  if (n === "CONFIRMED" || n === "COMPLETED") return "success" as const;
  if (n === "AWAITING_PAYMENT" || n === "PENDING" || n === "REQUESTED") return "warning" as const;
  if (n === "CANCELLED" || n === "NO_SHOW" || n === "RESCHEDULED") return "danger" as const;
  return "secondary" as const;
}

function statusBorderClass(status: string) {
  const n = normalizeStatus(status);
  if (n === "IN_PROGRESS" || n === "CHECKED_IN") return "border-l-primary/60";
  if (n === "CONFIRMED") return "border-l-success/60";
  if (n === "AWAITING_PAYMENT" || n === "PENDING" || n === "REQUESTED") return "border-l-warning/60";
  if (n === "CANCELLED" || n === "NO_SHOW" || n === "RESCHEDULED") return "border-l-danger/40";
  return "border-l-border";
}

function canCancel(status: string) {
  const n = normalizeStatus(status);
  return ["PENDING", "REQUESTED", "AWAITING_PAYMENT", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"].includes(n);
}

function canReschedule(status: string) {
  const n = normalizeStatus(status);
  return ["PENDING", "REQUESTED", "AWAITING_PAYMENT", "CONFIRMED"].includes(n);
}

function toDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lusaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

function zambiaDateTimeToIso(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lusaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(localAsUtc));
  const values = Object.fromEntries(parts.map((part) => [part.type, Number(part.value)]));
  const representedAsUtc = Date.UTC(values.year, values.month - 1, values.day, values.hour, values.minute);
  return new Date(localAsUtc - (representedAsUtc - localAsUtc)).toISOString();
}

// ─── Inline Alert ─────────────────────────────────────────

function InlineAlert({ alert, onDismiss }: { alert: AlertState; onDismiss: () => void }) {
  if (!alert) return null;
  const isError = alert.type === "error";
  return (
    <div className={cn(
      "flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm",
      isError ? "border-danger/30 bg-danger/5 text-danger" : "border-success/30 bg-success/5 text-success",
    )}>
      {isError ? <AlertCircle className="mt-0.5 size-4 shrink-0" /> : <CheckCircle className="mt-0.5 size-4 shrink-0" />}
      <p className="flex-1">{alert.message}</p>
      <button type="button" onClick={onDismiss} className="shrink-0 opacity-60 hover:opacity-100">✕</button>
    </div>
  );
}

// ─── Reschedule Panel ─────────────────────────────────────

function ReschedulePanel({
  appointment,
  onDone,
  onChanged,
}: {
  appointment: Appointment;
  onDone: () => void;
  onChanged: () => void;
}) {
  const [alert, setAlert] = useState<AlertState>(null);
  const [form, setForm] = useState({
    newStartTime: toDatetimeLocal(appointment.startsAt),
    newEndTime: toDatetimeLocal(appointment.endsAt),
  });
  const [reschedule, { loading }] = useMutation(RESCHEDULE_APPOINTMENT_MUTATION);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setAlert(null);
    const start = new Date(form.newStartTime);
    const end = new Date(form.newEndTime);
    const startIso = zambiaDateTimeToIso(form.newStartTime);
    const endIso = zambiaDateTimeToIso(form.newEndTime);
    if (!startIso || !endIso || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      setAlert({ type: "error", message: "Choose a valid end time after the start time." });
      return;
    }
    try {
      await reschedule({
        variables: {
          appointmentId: appointment.id,
          newStartTime: startIso,
          newEndTime: endIso,
        },
      });
      setAlert({ type: "success", message: "Appointment rescheduled." });
      onChanged();
      setTimeout(onDone, 1200);
    } catch (error) {
      setAlert({ type: "error", message: getGraphQLErrorMessage(error, "Failed to reschedule. Check the new times and try again.") });
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Reschedule</p>
      <InlineAlert alert={alert} onDismiss={() => setAlert(null)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`rs-start-${appointment.id}`}>New start time</Label>
          <input
            id={`rs-start-${appointment.id}`}
            type="datetime-local"
            required
            value={form.newStartTime}
            onChange={(e) => setForm((p) => ({ ...p, newStartTime: e.target.value }))}
            className="flex h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`rs-end-${appointment.id}`}>New end time</Label>
          <input
            id={`rs-end-${appointment.id}`}
            type="datetime-local"
            required
            value={form.newEndTime}
            onChange={(e) => setForm((p) => ({ ...p, newEndTime: e.target.value }))}
            className="flex h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" size="sm" disabled={loading}>
          {loading ? "Saving..." : "Confirm Reschedule"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

// ─── Cancel Panel ─────────────────────────────────────────

function CancelPanel({
  appointment,
  onDone,
  onChanged,
}: {
  appointment: Appointment;
  onDone: () => void;
  onChanged: () => void;
}) {
  const [alert, setAlert] = useState<AlertState>(null);
  const [reason, setReason] = useState("");
  const [cancel, { loading }] = useMutation(CANCEL_APPOINTMENT_MUTATION);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setAlert(null);
    try {
      await cancel({
        variables: { appointmentId: appointment.id, reason: reason || undefined },
      });
      setAlert({ type: "success", message: "Appointment cancelled." });
      onChanged();
      setTimeout(onDone, 1200);
    } catch (error) {
      setAlert({ type: "error", message: getGraphQLErrorMessage(error, "Failed to cancel appointment.") });
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <InlineAlert alert={alert} onDismiss={() => setAlert(null)} />
      <div className="space-y-1.5">
        <Label htmlFor={`cancel-reason-${appointment.id}`}>Reason (optional)</Label>
        <Textarea
          id={`cancel-reason-${appointment.id}`}
          rows={2}
          maxLength={500}
          placeholder="Provide a reason for the patient..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-danger px-3 text-xs font-medium text-white transition hover:bg-danger/90 disabled:pointer-events-none disabled:opacity-50"
        >
          {loading ? "Cancelling..." : "Cancel Appointment"}
        </button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>Keep</Button>
      </div>
    </form>
  );
}

// ─── Appointment Card ─────────────────────────────────────

type PanelOpen = "reschedule" | "cancel" | "cash" | null;

function CashPaymentPanel({
  appointment,
  onDone,
  onChanged,
}: {
  appointment: Appointment;
  onDone: () => void;
  onChanged: () => void;
}) {
  const [alert, setAlert] = useState<AlertState>(null);
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [recordCash, { loading }] = useMutation(RECORD_APPOINTMENT_CASH_PAYMENT_MUTATION);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setAlert(null);
    try {
      await recordCash({
        variables: {
          appointmentId: appointment.id,
          reference: reference || undefined,
          note: note || undefined,
        },
      });
      setAlert({ type: "success", message: "Cash payment recorded and appointment confirmed." });
      onChanged();
      setTimeout(onDone, 1200);
    } catch (error) {
      setAlert({ type: "error", message: getGraphQLErrorMessage(error, "Failed to record cash payment.") });
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <InlineAlert alert={alert} onDismiss={() => setAlert(null)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`cash-reference-${appointment.id}`}>Receipt or reference (optional)</Label>
          <Input
            id={`cash-reference-${appointment.id}`}
            maxLength={120}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Receipt number"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`cash-note-${appointment.id}`}>Note (optional)</Label>
          <Input
            id={`cash-note-${appointment.id}`}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a short note"
          />
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={loading}>
          {loading ? "Recording..." : "Record cash"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

function AppointmentCard({
  appointment,
  onChanged,
}: {
  appointment: Appointment;
  onChanged: () => void;
}) {
  const [panel, setPanel] = useState<PanelOpen>(null);
  const reschedulable = canReschedule(appointment.status);
  const cancellable = canCancel(appointment.status);
  const awaitingPayment = normalizeStatus(appointment.status) === "AWAITING_PAYMENT";
  const isCancelled = ["CANCELLED", "NO_SHOW", "RESCHEDULED"].includes(normalizeStatus(appointment.status));
  const canJoinVideo = canJoinVideoConsultation(appointment.consultationType, appointment.status);

  return (
    <div className={cn(
      "rounded-lg border-l-4 bg-surface",
      statusBorderClass(appointment.status),
    )}>
      <div className="px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <p className="text-base font-semibold text-text">
              {appointment.patientName ?? "Patient"}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
              <span className="flex items-center gap-1">
                <Clock className="size-3.5" />
                {formatDateTime(appointment.startsAt)}
                {appointment.endsAt ? ` – ${new Date(appointment.endsAt).toLocaleString("en-ZM", { timeZone: "Africa/Lusaka", hour: "numeric", minute: "2-digit" })}` : ""}
              </span>
              {appointment.consultationType ? (
                <span className="flex items-center gap-1">
                  <Calendar className="size-3.5" />
                  <span className="capitalize">{appointment.consultationType.replace(/_/g, " ")}</span>
                </span>
              ) : null}
            </div>
            {isCancelled && appointment.cancelReason ? (
              <p className="text-xs text-muted">Reason: {appointment.cancelReason}</p>
            ) : null}
          </div>

          <div className="shrink-0">
            <Badge variant={getStatusVariant(appointment.status)}>
              {formatStatus(appointment.status)}
            </Badge>
          </div>
        </div>

        {/* Actions row */}
        <div className="mt-4 flex flex-wrap gap-2">
          {canJoinVideo ? (
            <Button href={`/consultant/appointments/${appointment.id}/video`} size="sm">
              <Video className="size-4" />
              Join video consultation
            </Button>
          ) : null}

          {awaitingPayment ? (
            <Button type="button" variant="secondary" size="sm" onClick={() => setPanel("cash")}>Record cash</Button>
          ) : null}
          {reschedulable ? (
            <Button type="button" variant="secondary" size="sm" onClick={() => setPanel("reschedule")}>Reschedule</Button>
          ) : null}
          {cancellable ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setPanel("cancel")}>Cancel appointment</Button>
          ) : null}
        </div>

        {panel === "reschedule" ? (
          <DetailModal title="Reschedule appointment" subtitle={appointment.patientName ?? "Patient"} onClose={() => setPanel(null)} className="sm:max-w-xl">
            <ReschedulePanel appointment={appointment} onDone={() => setPanel(null)} onChanged={onChanged} />
          </DetailModal>
        ) : null}
        {panel === "cancel" ? (
          <DetailModal title="Cancel appointment" subtitle={appointment.patientName ?? "Patient"} onClose={() => setPanel(null)} className="sm:max-w-xl">
            <CancelPanel appointment={appointment} onDone={() => setPanel(null)} onChanged={onChanged} />
          </DetailModal>
        ) : null}
        {panel === "cash" ? (
          <DetailModal title="Record cash payment" subtitle={appointment.patientName ?? "Patient"} onClose={() => setPanel(null)} className="sm:max-w-xl">
            <CashPaymentPanel appointment={appointment} onDone={() => setPanel(null)} onChanged={onChanged} />
          </DetailModal>
        ) : null}
      </div>
    </div>
  );
}

// ─── Main Worklist ────────────────────────────────────────

const PAGE_SIZE = 25;
const TABS: Array<{ key: Tab; label: string; description: string }> = [
  { key: "TODAY", label: "Today", description: "Appointments scheduled for today." },
  { key: "UPCOMING", label: "Upcoming", description: "Future appointments that are still active." },
  { key: "HISTORY", label: "History", description: "Past, completed, cancelled, rescheduled, and missed appointments." },
];

export function GraphqlConsultantAppointmentsWorklist() {
  const [activeTab, setActiveTab] = useState<Tab>("TODAY");
  const [page, setPage] = useState(1);
  const { data, loading, error, refetch } = useQuery<{
    consultantAppointmentsPage: {
      items: Appointment[];
      total: number;
      page: number;
      limit: number;
    };
  }>(CONSULTANT_APPOINTMENTS_PAGE_QUERY, {
    variables: { view: activeTab, page, limit: PAGE_SIZE },
    fetchPolicy: "cache-and-network",
    notifyOnNetworkStatusChange: true,
  });
  const worklist = data?.consultantAppointmentsPage;
  const appointments = worklist?.items ?? [];
  const total = worklist?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function changeTab(view: Tab) {
    setActiveTab(view);
    setPage(1);
  }

  function refreshAppointments() {
    setPage(1);
    void refetch({ view: activeTab, page: 1, limit: PAGE_SIZE }).catch(() => undefined);
  }

  return (
    <section className="space-y-5" aria-label="Consultant appointments">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Appointment view">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => changeTab(tab.key)}
              className={cn(
                "rounded-xl border px-4 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
                activeTab === tab.key
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-surface text-text hover:bg-background",
              )}
              aria-pressed={activeTab === tab.key}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {worklist ? <p className="text-sm text-muted">{total} {total === 1 ? "appointment" : "appointments"}</p> : null}
      </div>

      {error && !worklist ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm">
          <p role="alert" className="text-danger">{getGraphQLErrorMessage(error, "We couldn’t load appointments.")}</p>
          <Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch()}>Try again</Button>
        </div>
      ) : null}

      {error && worklist ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3 text-sm text-warning">
          <p role="alert">Showing saved appointments. We couldn’t refresh this view.</p>
          <Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch()}>Retry</Button>
        </div>
      ) : null}

      {loading && !worklist ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-lg bg-border/40" />
          ))}
        </div>
      ) : null}

      {!loading && !error && worklist && appointments.length === 0 ? (
        <div className="border-y border-border py-12 text-center">
          <Calendar className="mx-auto size-8 text-muted/50" />
          <p className="mt-3 text-sm font-medium text-text">No {TABS.find((tab) => tab.key === activeTab)?.label.toLowerCase()} appointments</p>
          <p className="mt-1 text-sm text-muted">{TABS.find((tab) => tab.key === activeTab)?.description}</p>
        </div>
      ) : null}

      {appointments.length > 0 ? (
        <ul aria-label={`${TABS.find((tab) => tab.key === activeTab)?.label} appointments`} className="divide-y divide-border border-y border-border">
          {appointments.map((appointment) => (
            <li key={appointment.id} className="py-3 first:pt-0 last:pb-0">
              <AppointmentCard appointment={appointment} onChanged={refreshAppointments} />
            </li>
          ))}
        </ul>
      ) : null}

      {worklist && totalPages > 1 ? (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <p className="text-xs text-muted">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total} appointments</p>
          <div className="flex items-center gap-3">
            <Button type="button" size="sm" variant="ghost" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>
              <ChevronLeft className="size-4" /> Previous
            </Button>
            <span className="text-xs tabular-nums text-muted">Page {page} of {totalPages}</span>
            <Button type="button" size="sm" variant="ghost" disabled={page >= totalPages || loading} onClick={() => setPage((current) => current + 1)}>
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
        </footer>
      ) : null}
    </section>
  );
}
