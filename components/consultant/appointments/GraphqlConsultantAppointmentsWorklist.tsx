"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@apollo/client";
import { ArrowLeft, ArrowRight, Calendar, Clock, CheckCircle, AlertCircle, ChevronLeft, ChevronRight, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { DetailModal } from "@/components/ui/detail-modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Panel, PanelBody } from "@/components/ui/panel";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineNotice } from "@/components/ui/inline-notice";
import { PageToolbar } from "@/components/ui/page-toolbar";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { SurfaceSection } from "@/components/ui/surface-section";
import { Textarea } from "@/components/ui/textarea";
import {
  CANCEL_APPOINTMENT_MUTATION,
  CONSULTANT_APPOINTMENT_DETAIL_QUERY,
  CONSULTANT_APPOINTMENTS_PAGE_QUERY,
  RESCHEDULE_APPOINTMENT_MUTATION,
} from "@/lib/bookings/graphql";
import { getGraphQLErrorMessage } from "@/features/auth/auth-context";
import { cn } from "@/lib/utils/cn";
import { canJoinVideoConsultation } from "@/lib/video-consultation-graphql";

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
  followUpStatus?: string | null;
  followUpRequestedAt?: string | null;
  followUpDecidedAt?: string | null;
  followUpMessage?: string | null;
  followUpResponseMessage?: string | null;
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

type PanelOpen = "reschedule" | "cancel" | null;

function AppointmentActions({ appointment, onChanged }: { appointment: Appointment; onChanged: () => void }) {
  const [panel, setPanel] = useState<PanelOpen>(null);
  const reschedulable = canReschedule(appointment.status);
  const cancellable = canCancel(appointment.status);
  const canJoinVideo = canJoinVideoConsultation(appointment.consultationType, appointment.status);

  return (
    <div className="flex flex-wrap gap-2">
      {canJoinVideo ? <Button href={`/consultant/appointments/${appointment.id}/video`} size="sm"><Video className="size-4" />Join video consultation</Button> : null}
      {reschedulable ? <Button type="button" variant="secondary" size="sm" onClick={() => setPanel("reschedule")}>Reschedule</Button> : null}
      {cancellable ? <Button type="button" variant="ghost" size="sm" onClick={() => setPanel("cancel")}>Cancel appointment</Button> : null}
      {panel === "reschedule" ? <DetailModal title="Reschedule appointment" subtitle={appointment.patientName ?? "Patient"} onClose={() => setPanel(null)} className="sm:max-w-xl"><ReschedulePanel appointment={appointment} onDone={() => setPanel(null)} onChanged={onChanged} /></DetailModal> : null}
      {panel === "cancel" ? <DetailModal title="Cancel appointment" subtitle={appointment.patientName ?? "Patient"} onClose={() => setPanel(null)} className="sm:max-w-xl"><CancelPanel appointment={appointment} onDone={() => setPanel(null)} onChanged={onChanged} /></DetailModal> : null}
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
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);
  const { data, loading, error, refetch } = useQuery<{
    consultantAppointmentsPage: {
      items: Appointment[];
      total: number;
      page: number;
      limit: number;
    };
  }, { view: Tab; search?: string; page: number; limit: number }>(CONSULTANT_APPOINTMENTS_PAGE_QUERY, {
    variables: { view: activeTab, search: debouncedSearch || undefined, page, limit: PAGE_SIZE },
    fetchPolicy: "cache-and-network",
    notifyOnNetworkStatusChange: true,
  });
  const worklist = data?.consultantAppointmentsPage;
  const appointments = worklist?.items ?? [];
  const total = worklist?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const columns: DataTableColumn<Appointment>[] = [
    { key: "date", header: "Date & time", className: "whitespace-nowrap text-sm tabular-nums text-muted", render: (item) => <span className="inline-flex items-center gap-2"><Clock className="size-4 text-primary" aria-hidden="true" />{formatDateTime(item.startsAt)}</span> },
    { key: "patient", header: "Patient", render: (item) => <span className="font-semibold text-ink">{item.patientName ?? "Patient"}</span> },
    { key: "type", header: "Consultation", className: "capitalize text-sm text-muted", render: (item) => item.consultationType?.replace(/_/g, " ") ?? "Not specified" },
    { key: "status", header: "Status", render: (item) => <Badge variant={getStatusVariant(item.status)}>{formatStatus(item.status)}</Badge> },
    { key: "action", header: "", className: "w-36 text-right", headerClassName: "w-36", render: (item) => <Button href={`/consultant/appointments/${item.id}`} variant="secondary" size="sm">View details<ArrowRight className="size-3.5" aria-hidden="true" /></Button> },
  ];

  function changeTab(view: Tab) {
    setActiveTab(view);
    setPage(1);
  }

  function refreshAppointments() {
    setPage(1);
    void refetch({ view: activeTab, search: debouncedSearch || undefined, page: 1, limit: PAGE_SIZE }).catch(() => undefined);
  }

  return (
    <SurfaceSection className="space-y-5" aria-label="Consultant appointments">
      <PageToolbar
        search={<Input aria-label="Search appointments by patient name or email" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search patients by name or email" className="bg-white" />}
        filters={<div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Appointment view">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => changeTab(tab.key)}
              className={cn(
                "rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
                activeTab === tab.key
                  ? "bg-white font-semibold text-primary"
                  : "text-slate-600 hover:bg-white/70 hover:text-slate-900",
              )}
              aria-pressed={activeTab === tab.key}
            >
              {tab.label}
            </button>
          ))}
        </div>}
        actions={worklist ? <span className="text-sm text-muted">{total} {total === 1 ? "appointment" : "appointments"}</span> : null}
      />

      {error && !worklist ? (
        <InlineNotice tone="error" action={<Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch()}>Try again</Button>}>{getGraphQLErrorMessage(error, "We couldn’t load appointments.")}</InlineNotice>
      ) : null}

      {error && worklist ? (
        <InlineNotice tone="warning" action={<Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch()}>Retry</Button>}>Showing saved appointments. We couldn’t refresh this view.</InlineNotice>
      ) : null}

      {loading && !worklist ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : null}

      {!loading && !error && worklist && appointments.length === 0 ? (
        <EmptyState icon={Calendar} title={debouncedSearch ? "No appointments match this search" : `No ${TABS.find((tab) => tab.key === activeTab)?.label.toLowerCase()} appointments`} description={debouncedSearch ? "Try another patient name or email." : TABS.find((tab) => tab.key === activeTab)?.description} />
      ) : null}

      {appointments.length > 0 ? (
        <DataTable label={`${TABS.find((tab) => tab.key === activeTab)?.label} appointments`} rows={appointments} columns={columns} getRowKey={(item) => item.id} tableClassName="min-w-[56rem] text-sm" />
      ) : null}

      {worklist && totalPages > 1 ? (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
          <p className="text-xs text-muted">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total} appointments</p>
          <PaginationControls page={page} pageCount={totalPages} onPageChange={setPage} />
        </footer>
      ) : null}
    </SurfaceSection>
  );
}

type AppointmentDetailData = { appointment: Appointment | null };

export function ConsultantAppointmentDetail({ appointmentId }: { appointmentId: string }) {
  const detailQuery = useQuery<AppointmentDetailData, { id: string }>(CONSULTANT_APPOINTMENT_DETAIL_QUERY, {
    variables: { id: appointmentId },
    fetchPolicy: "cache-and-network",
  });
  const appointment = detailQuery.data?.appointment;

  if (detailQuery.loading && !appointment) {
    return <div className="h-72 animate-pulse rounded-lg bg-border/40" />;
  }

  if (detailQuery.error || !appointment) {
    return (
      <Container className="space-y-6 py-2">
        <PageHeader title="Appointment" breadcrumbs={[{ label: "Appointments", href: "/consultant/appointments" }, { label: "Details" }]} />
        <Panel><PanelBody className="flex flex-wrap items-center justify-between gap-3">
          <p role="alert" className="text-sm text-danger">{getGraphQLErrorMessage(detailQuery.error, "This appointment could not be loaded.")}</p>
          <Button type="button" size="sm" variant="secondary" disabled={detailQuery.loading} onClick={() => void detailQuery.refetch()}>Retry</Button>
        </PanelBody></Panel>
      </Container>
    );
  }

  const isClosed = ["CANCELLED", "COMPLETED", "NO_SHOW", "RESCHEDULED"].includes(normalizeStatus(appointment.status));
  const onChanged = () => void detailQuery.refetch().catch(() => undefined);

  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        title={appointment.patientName || "Appointment"}
        description={`${appointment.consultationType?.replace(/_/g, " ") ?? "Consultation"} · ${formatDateTime(appointment.startsAt)}`}
        breadcrumbs={[{ label: "Appointments", href: "/consultant/appointments" }, { label: "Details" }]}
        actions={<Button href={`/consultant/patients/${appointment.patientId}`} variant="secondary" size="sm">Patient workspace</Button>}
      />

      <Panel>
        <PanelBody className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div><p className="text-sm font-medium text-text">Appointment status</p><p className="mt-1 text-sm text-muted">{formatDateTime(appointment.startsAt)}{appointment.endsAt ? ` – ${new Date(appointment.endsAt).toLocaleString("en-ZM", { timeZone: "Africa/Lusaka", hour: "numeric", minute: "2-digit" })}` : ""}</p></div>
            <Badge variant={getStatusVariant(appointment.status)}>{formatStatus(appointment.status)}</Badge>
          </div>

          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            <div><dt className="text-xs text-muted">Patient</dt><dd className="mt-1 text-sm font-medium text-text">{appointment.patientName || "Patient"}</dd></div>
            <div><dt className="text-xs text-muted">Consultant</dt><dd className="mt-1 text-sm font-medium text-text">{appointment.providerName || "Assigned consultant"}</dd></div>
            <div><dt className="text-xs text-muted">Consultation type</dt><dd className="mt-1 text-sm font-medium capitalize text-text">{appointment.consultationType?.replace(/_/g, " ") || "Not specified"}</dd></div>
            <div><dt className="text-xs text-muted">Booking source</dt><dd className="mt-1 text-sm font-medium capitalize text-text">{appointment.source?.toLowerCase().replace(/_/g, " ") || "Not specified"}</dd></div>
            {appointment.completedAt ? <div><dt className="text-xs text-muted">Completed</dt><dd className="mt-1 text-sm font-medium text-text">{formatDateTime(appointment.completedAt)}</dd></div> : null}
            {appointment.cancelledAt ? <div><dt className="text-xs text-muted">Cancelled</dt><dd className="mt-1 text-sm font-medium text-text">{formatDateTime(appointment.cancelledAt)}</dd></div> : null}
            {appointment.cancelReason ? <div className="sm:col-span-2"><dt className="text-xs text-muted">Cancellation or reschedule note</dt><dd className="mt-1 text-sm text-text">{appointment.cancelReason}</dd></div> : null}
            {appointment.rescheduledFromAppointmentId ? <div><dt className="text-xs text-muted">Rescheduled from</dt><dd className="mt-1"><Link className="text-sm font-medium text-primary hover:underline" href={`/consultant/appointments/${appointment.rescheduledFromAppointmentId}`}>View previous appointment</Link></dd></div> : null}
            {appointment.followUpStatus ? <div><dt className="text-xs text-muted">Follow-up request</dt><dd className="mt-1 text-sm font-medium capitalize text-text">{appointment.followUpStatus.toLowerCase()}</dd></div> : null}
            {appointment.followUpMessage ? <div className="sm:col-span-2"><dt className="text-xs text-muted">Patient’s follow-up message</dt><dd className="mt-1 text-sm text-text">{appointment.followUpMessage}</dd></div> : null}
            {appointment.followUpResponseMessage ? <div className="sm:col-span-2"><dt className="text-xs text-muted">Follow-up response</dt><dd className="mt-1 text-sm text-text">{appointment.followUpResponseMessage}</dd></div> : null}
          </dl>

          {!isClosed ? <div className="border-t border-border pt-4"><p className="mb-3 text-sm font-semibold text-text">Appointment actions</p><AppointmentActions appointment={appointment} onChanged={onChanged} /></div> : null}
        </PanelBody>
      </Panel>
    </Container>
  );
}
