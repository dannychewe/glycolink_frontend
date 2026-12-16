"use client";

import { FormEvent, useEffect, useState, type ReactNode } from "react";
import { useLazyQuery, useMutation, useQuery } from "@apollo/client";
import {
  CalendarClock,
  CalendarX,
  Eye,
  Plus,
  Trash2,
} from "lucide-react";
import { getGraphQLErrorCode, getGraphQLErrorMessage } from "@/features/auth/auth-context";
import {
  ADD_AVAILABILITY_EXCEPTION_MUTATION,
  CONSULTANT_AVAILABILITY_QUERY,
  DELETE_AVAILABILITY_EXCEPTION_MUTATION,
  DELETE_AVAILABILITY_RULE_MUTATION,
  MY_PROVIDER_PROFILE_QUERY,
  PREVIEW_SLOTS_QUERY,
  PROVIDER_WEEKDAY_OPTIONS,
  SET_AVAILABILITY_RULE_MUTATION,
} from "@/lib/consultant/provider-lifecycle-graphql";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineNotice } from "@/components/ui/inline-notice";
import { SectionHeading } from "@/components/ui/section-heading";
import { SurfaceSection } from "@/components/ui/surface-section";
import { DetailModal } from "@/components/ui/detail-modal";
import { cn } from "@/lib/utils/cn";

type AvailabilityRule = {
  id: string;
  weekday: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
  timezone: string;
  isActive: boolean;
};

type AvailabilityException = {
  id: string;
  date: string;
  isAvailable: boolean;
  overrideStartTime: string | null;
  overrideEndTime: string | null;
  reason: string | null;
};

type Slot = { startTime: string; endTime: string };
type AlertState = { type: "success" | "error"; message: string } | null;

const availabilityBase = "/consultant/availability";
const SLOT_OPTIONS = [
  { value: 15, label: "15 min" },
  { value: 20, label: "20 min" },
  { value: 30, label: "30 min" },
  { value: 45, label: "45 min" },
  { value: 60, label: "60 min" },
];

function toApiTime(value: string) {
  return value.length === 5 ? `${value}:00` : value;
}

function localDateInputValue() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function formatTime(value: string | null | undefined) {
  if (!value) return null;
  return value.slice(0, 5);
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-ZM", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function weekdayLabel(value: number) {
  return PROVIDER_WEEKDAY_OPTIONS.find((option) => option.value === value)?.label ?? `Day ${value}`;
}

function mapError(error: unknown) {
  const code = getGraphQLErrorCode(error);
  if (code === "PROVIDER_ACCESS_DENIED" || code === "TENANT_ACCESS_DENIED") {
    return "Access denied. Ensure your provider profile is approved.";
  }
  if (code === "PROVIDER_NOT_FOUND") return "Provider profile not found.";
  if (code === "INVALID_PROVIDER_STATE" || code === "INVALID_STATE_TRANSITION") {
    return "This action is not allowed in your current profile state.";
  }
  return getGraphQLErrorMessage(error, "Unable to save. Please try again.");
}

function useAvailability() {
  return useQuery<{
    myAvailabilityRules: AvailabilityRule[];
    myAvailabilityExceptions: AvailabilityException[];
  }>(CONSULTANT_AVAILABILITY_QUERY, { fetchPolicy: "network-only" });
}

function sortRules(rules: AvailabilityRule[]) {
  return rules.slice().sort((a, b) => a.weekday - b.weekday);
}

function sortExceptions(exceptions: AvailabilityException[]) {
  return exceptions.slice().sort((a, b) => a.date.localeCompare(b.date));
}

function InlineAlert({ alert, onDismiss }: { alert: AlertState; onDismiss: () => void }) {
  if (!alert) return null;
  const isError = alert.type === "error";

  return (
    <InlineNotice tone={isError ? "error" : "success"} action={<button type="button" onClick={onDismiss} className="font-medium">Dismiss</button>}>
      {alert.message}
    </InlineNotice>
  );
}

function LoadingBlocks() {
  return (
    <div className="space-y-4">
      <div className="h-24 animate-pulse rounded-lg bg-border/40" />
      <div className="h-40 animate-pulse rounded-lg bg-border/40" />
    </div>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <InlineNotice tone="error" action={<Button type="button" variant="secondary" size="sm" onClick={onRetry}>Retry</Button>}>
      Availability could not be loaded. Check your connection and try again.
    </InlineNotice>
  );
}

function AvailabilitySubnav({ current }: { current: "overview" | "schedule" | "exceptions" | "preview" }) {
  const items = [
    { key: "overview", label: "Overview", href: availabilityBase },
    { key: "schedule", label: "Weekly schedule", href: `${availabilityBase}/schedule` },
    { key: "exceptions", label: "Date exceptions", href: `${availabilityBase}/exceptions` },
    { key: "preview", label: "Slot preview", href: `${availabilityBase}/preview` },
  ] as const;

  return (
    <nav className="inline-flex max-w-full flex-wrap gap-1 rounded-2xl bg-slate-100 p-1" aria-label="Availability sections">
      {items.map((item) => (
        <Button key={item.key} href={item.href} variant="ghost" size="sm" aria-current={current === item.key ? "page" : undefined} className={cn("rounded-xl px-4", current === item.key ? "bg-white text-primary-700" : "text-muted hover:bg-white/70 hover:text-text")}>
          {item.label}
        </Button>
      ))}
    </nav>
  );
}

function AvailabilityHeader({ current, title, description, actions }: {
  current: "overview" | "schedule" | "exceptions" | "preview";
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={actions}
        breadcrumbs={current === "overview" ? undefined : [
          { label: "Availability", href: availabilityBase },
          { label: title },
        ]}
      />
      <AvailabilitySubnav current={current} />
    </>
  );
}

function RuleList({
  rules,
  deletingId,
  onDelete,
}: {
  rules: AvailabilityRule[];
  deletingId: string | null;
  onDelete?: (id: string) => void;
}) {
  if (rules.length === 0) {
    return <EmptyState title="No weekly schedule yet" description="Add your usual working hours to make appointment slots bookable." />;
  }

  return (
    <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white">
      {rules.map((rule) => (
        <div key={rule.id} className="flex items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className={cn("size-2 shrink-0 rounded-full", rule.isActive ? "bg-success" : "bg-border")} />
            <div>
              <p className="text-sm font-medium text-text">{weekdayLabel(rule.weekday)}</p>
              <p className="text-xs text-muted">
                {formatTime(rule.startTime)}-{formatTime(rule.endTime)} · {rule.slotMinutes} min · {rule.timezone}
              </p>
            </div>
          </div>
          {onDelete ? (
            <button
              type="button"
              aria-label={`Delete ${weekdayLabel(rule.weekday)} rule`}
              disabled={deletingId === rule.id}
              onClick={() => onDelete(rule.id)}
              className="inline-flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-danger/10 hover:text-danger disabled:opacity-40"
            >
              <Trash2 className="size-4" />
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function ExceptionList({
  exceptions,
  deletingId,
  onDelete,
}: {
  exceptions: AvailabilityException[];
  deletingId: string | null;
  onDelete?: (id: string) => void;
}) {
  if (exceptions.length === 0) {
    return <EmptyState title="No date exceptions" description="One-off changes to your usual availability will appear here." />;
  }

  return (
    <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white">
      {exceptions.map((exception) => (
        <div key={exception.id} className="flex items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className={cn("size-2 shrink-0 rounded-full", exception.isAvailable ? "bg-success" : "bg-danger")} />
            <div>
              <p className="text-sm font-medium text-text">{formatDate(exception.date)}</p>
              <p className="text-xs text-muted">
                {exception.isAvailable
                  ? exception.overrideStartTime
                    ? `${formatTime(exception.overrideStartTime)}-${formatTime(exception.overrideEndTime)} override`
                    : "Available using usual hours"
                  : "Unavailable"}
                {exception.reason ? ` · ${exception.reason}` : ""}
              </p>
            </div>
          </div>
          {onDelete ? (
            <button
              type="button"
              aria-label={`Delete exception for ${exception.date}`}
              disabled={deletingId === exception.id}
              onClick={() => onDelete(exception.id)}
              className="inline-flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-danger/10 hover:text-danger disabled:opacity-40"
            >
              <Trash2 className="size-4" />
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function ConsultantAvailabilityLifecycleManager() {
  const { data, loading, error, refetch } = useAvailability();
  const rules = sortRules(data?.myAvailabilityRules ?? []);
  const exceptions = sortExceptions(data?.myAvailabilityExceptions ?? []);
  const activeRules = rules.filter((rule) => rule.isActive).length;
  const unavailableExceptions = exceptions.filter((exception) => !exception.isAvailable).length;

  if (loading) return <LoadingBlocks />;

  return (
    <div className="space-y-6">
      <AvailabilityHeader
        current="overview"
        title="Availability"
        description="Manage bookable time in a clear order: weekly schedule, date exceptions, then patient-facing slot preview."
      />
      {error ? <LoadError onRetry={() => void refetch()} /> : null}

      <SurfaceSection className="grid gap-5 sm:grid-cols-3">
        <div className="flex items-start gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary-700"><CalendarClock className="size-5" /></span><div><p className="text-2xl font-semibold text-ink">{activeRules}</p><p className="text-sm font-medium text-text">Active weekly days</p><Button href={`${availabilityBase}/schedule`} variant="ghost" size="sm" className="mt-1 h-auto p-0 text-primary-700">Manage schedule</Button></div></div>
        <div className="flex items-start gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><CalendarX className="size-5" /></span><div><p className="text-2xl font-semibold text-ink">{exceptions.length}</p><p className="text-sm font-medium text-text">Date exceptions</p><p className="text-xs text-muted">{unavailableExceptions} unavailable</p><Button href={`${availabilityBase}/exceptions`} variant="ghost" size="sm" className="mt-1 h-auto p-0 text-primary-700">Manage exceptions</Button></div></div>
        <div className="flex items-start gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Eye className="size-5" /></span><div><p className="text-sm font-semibold text-text">Patient view</p><p className="text-sm text-muted">Preview the slots patients can book.</p><Button href={`${availabilityBase}/preview`} variant="ghost" size="sm" className="mt-1 h-auto p-0 text-primary-700">Preview slots</Button></div></div>
      </SurfaceSection>

      <div className="grid gap-6 xl:grid-cols-2">
        <SurfaceSection className="space-y-4">
          <SectionHeading title="Weekly schedule" action={<Button href={`${availabilityBase}/schedule`} variant="secondary" size="sm">Edit</Button>} />
          {error ? <p className="text-sm text-muted">Schedule unavailable until the request succeeds.</p> : <RuleList rules={rules} deletingId={null} />}
        </SurfaceSection>
        <SurfaceSection className="space-y-4">
          <SectionHeading title="Upcoming exceptions" action={<Button href={`${availabilityBase}/exceptions`} variant="secondary" size="sm">Manage</Button>} />
          {error ? <p className="text-sm text-muted">Exceptions unavailable until the request succeeds.</p> : <ExceptionList exceptions={exceptions.slice(0, 6)} deletingId={null} />}
        </SurfaceSection>
      </div>
    </div>
  );
}

export function ConsultantAvailabilitySchedulePageView() {
  const [alert, setAlert] = useState<AlertState>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    weekday: 1,
    startTime: "08:00",
    endTime: "16:00",
    slotMinutes: 30,
    timezone: "Africa/Lusaka",
    isActive: true,
  });
  const [formEdited, setFormEdited] = useState(false);
  const { data, loading, error: loadError, refetch } = useAvailability();
  const [setAvailabilityRule, { loading: saving }] = useMutation(SET_AVAILABILITY_RULE_MUTATION);
  const [deleteRule] = useMutation(DELETE_AVAILABILITY_RULE_MUTATION);
  const rules = sortRules(data?.myAvailabilityRules ?? []);

  useEffect(() => {
    if (formEdited) return;
    const existing = (data?.myAvailabilityRules ?? []).find((rule) => rule.weekday === form.weekday);
    if (!existing) return;
    setForm((current) => ({
      ...current,
      startTime: existing.startTime.slice(0, 5),
      endTime: existing.endTime.slice(0, 5),
      slotMinutes: existing.slotMinutes,
      timezone: existing.timezone,
      isActive: existing.isActive,
    }));
  }, [formEdited, form.weekday, data?.myAvailabilityRules]);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setAlert(null);

    try {
      await setAvailabilityRule({
        variables: {
          data: {
            weekday: form.weekday,
            startTime: toApiTime(form.startTime),
            endTime: toApiTime(form.endTime),
            slotMinutes: form.slotMinutes,
            timezone: form.timezone,
            isActive: form.isActive,
          },
        },
      });
      await refetch();
      setFormEdited(false);
      setFormOpen(false);
      setAlert({ type: "success", message: `${weekdayLabel(form.weekday)} schedule saved.` });
    } catch (error) {
      setAlert({ type: "error", message: mapError(error) });
    }
  }

  async function handleDelete(ruleId: string) {
    setDeletingId(ruleId);
    try {
      await deleteRule({ variables: { ruleId } });
      await refetch();
      setAlert({ type: "success", message: "Weekly schedule removed." });
    } catch (error) {
      setAlert({ type: "error", message: mapError(error) });
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) return <LoadingBlocks />;

  return (
    <div className="space-y-6">
      <AvailabilityHeader
        current="schedule"
        title="Weekly schedule"
        description="Define your normal working days. Saving a rule for the same day replaces that day."
        actions={<Button type="button" onClick={() => setFormOpen(true)} disabled={Boolean(loadError)}><Plus className="size-4" /> Add day</Button>}
      />
      <InlineAlert alert={alert} onDismiss={() => setAlert(null)} />
      {loadError ? <LoadError onRetry={() => void refetch()} /> : null}

      {loadError ? <p className="text-sm text-muted">Schedule is unavailable until the request succeeds.</p> : <RuleList rules={rules} deletingId={deletingId} onDelete={(id) => void handleDelete(id)} />}

      {formOpen ? <DetailModal title="Add or update a day" subtitle="Set your regular appointment hours for one weekday." onClose={() => setFormOpen(false)} className="sm:max-w-xl"><form onSubmit={(event) => void handleSave(event)} className="space-y-5">
        <p className="text-sm font-medium text-text">Add or update a day</p>
        <div className="space-y-2">
          <Label htmlFor="weekday">Day</Label>
          <select
            id="weekday"
            className="flex h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            value={form.weekday}
            onChange={(event) => {
              const weekday = Number(event.target.value);
              const existing = rules.find((rule) => rule.weekday === weekday);
              setFormEdited(true);
              setForm((current) => ({
                ...current,
                weekday,
                startTime: existing ? existing.startTime.slice(0, 5) : "08:00",
                endTime: existing ? existing.endTime.slice(0, 5) : "16:00",
                slotMinutes: existing?.slotMinutes ?? 30,
                timezone: existing?.timezone ?? "Africa/Lusaka",
                isActive: existing?.isActive ?? true,
              }));
            }}
          >
            {PROVIDER_WEEKDAY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="startTime">Start time</Label>
            <Input id="startTime" type="time" value={form.startTime} onChange={(event) => { setFormEdited(true); setForm((current) => ({ ...current, startTime: event.target.value })); }} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="endTime">End time</Label>
            <Input id="endTime" type="time" value={form.endTime} onChange={(event) => { setFormEdited(true); setForm((current) => ({ ...current, endTime: event.target.value })); }} required />
          </div>
        </div>
        {form.startTime && form.endTime && form.startTime >= form.endTime ? (
          <p className="text-sm text-danger" role="alert">End time must be later than start time.</p>
        ) : null}

        <div className="space-y-2">
          <Label>Slot length</Label>
          <div className="flex flex-wrap gap-2">
            {SLOT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => { setFormEdited(true); setForm((current) => ({ ...current, slotMinutes: option.value })); }}
                className={cn(
                  "rounded-lg border px-3.5 py-2 text-sm font-medium transition",
                  form.slotMinutes === option.value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-text hover:border-primary/40",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="timezone">Timezone</Label>
          <Input id="timezone" value={form.timezone} readOnly aria-describedby="timezoneHelp" />
          <p id="timezoneHelp" className="text-xs text-muted">Appointments use Naje Health local time.</p>
        </div>

        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(event) => { setFormEdited(true); setForm((current) => ({ ...current, isActive: event.target.checked })); }}
          />
          <span className="text-sm text-text">{form.isActive ? "Rule is active" : "Rule is inactive"}</span>
        </label>

        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" disabled={saving} onClick={() => setFormOpen(false)}>Cancel</Button><Button type="submit" disabled={saving || Boolean(loadError) || form.startTime >= form.endTime}>{saving ? "Saving..." : "Save schedule"}</Button></div>
      </form></DetailModal> : null}
    </div>
  );
}

export function ConsultantAvailabilityExceptionsPageView() {
  const [alert, setAlert] = useState<AlertState>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    date: "",
    isAvailable: false,
    overrideStartTime: "",
    overrideEndTime: "",
    reason: "",
  });
  const { data, loading, error: loadError, refetch } = useAvailability();
  const [addException, { loading: saving }] = useMutation(ADD_AVAILABILITY_EXCEPTION_MUTATION);
  const [deleteException] = useMutation(DELETE_AVAILABILITY_EXCEPTION_MUTATION);
  const exceptions = sortExceptions(data?.myAvailabilityExceptions ?? []);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setAlert(null);

    const partialOverride = Boolean(form.overrideStartTime) !== Boolean(form.overrideEndTime);
    if (partialOverride) {
      setAlert({ type: "error", message: "Provide both override start and end times, or neither." });
      return;
    }

    try {
      await addException({
        variables: {
          data: {
            date: form.date,
            isAvailable: form.isAvailable,
            overrideStartTime: form.overrideStartTime ? toApiTime(form.overrideStartTime) : undefined,
            overrideEndTime: form.overrideEndTime ? toApiTime(form.overrideEndTime) : undefined,
            reason: form.reason || undefined,
          },
        },
      });
      await refetch();
      setForm({ date: "", isAvailable: false, overrideStartTime: "", overrideEndTime: "", reason: "" });
      setFormOpen(false);
      setAlert({ type: "success", message: "Date exception saved." });
    } catch (error) {
      setAlert({ type: "error", message: mapError(error) });
    }
  }

  async function handleDelete(exceptionId: string) {
    setDeletingId(exceptionId);
    try {
      await deleteException({ variables: { exceptionId } });
      await refetch();
      setAlert({ type: "success", message: "Date exception removed." });
    } catch (error) {
      setAlert({ type: "error", message: mapError(error) });
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) return <LoadingBlocks />;

  return (
    <div className="space-y-6">
      <AvailabilityHeader
        current="exceptions"
        title="Date exceptions"
        description="Block a specific date or set one-off custom hours."
        actions={<Button type="button" onClick={() => setFormOpen(true)} disabled={Boolean(loadError)}><Plus className="size-4" /> Add exception</Button>}
      />
      <InlineAlert alert={alert} onDismiss={() => setAlert(null)} />
      {loadError ? <LoadError onRetry={() => void refetch()} /> : null}

      {loadError ? <p className="text-sm text-muted">Exceptions are unavailable until the request succeeds.</p> : <ExceptionList exceptions={exceptions} deletingId={deletingId} onDelete={(id) => void handleDelete(id)} />}

      {formOpen ? <DetailModal title="Add date exception" subtitle="Make a one-off change to your weekly availability." onClose={() => setFormOpen(false)} className="sm:max-w-xl"><form onSubmit={(event) => void handleSave(event)} className="space-y-5">
        <p className="text-sm font-medium text-text">Add or update an exception</p>
        <div className="space-y-2">
          <Label htmlFor="exceptionDate">Date</Label>
          <Input id="exceptionDate" type="date" min={localDateInputValue()} value={form.date} onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))} required />
        </div>

        <div className="space-y-2">
          <Label>Availability</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button type="button" variant={!form.isAvailable ? "primary" : "secondary"} onClick={() => setForm((current) => ({ ...current, isAvailable: false, overrideStartTime: "", overrideEndTime: "" }))}>
              Unavailable
            </Button>
            <Button type="button" variant={form.isAvailable ? "primary" : "secondary"} onClick={() => setForm((current) => ({ ...current, isAvailable: true }))}>
              Available
            </Button>
          </div>
        </div>

        {form.isAvailable ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="overrideStart">Override start</Label>
              <Input id="overrideStart" type="time" value={form.overrideStartTime} onChange={(event) => setForm((current) => ({ ...current, overrideStartTime: event.target.value }))} required={Boolean(form.overrideEndTime)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="overrideEnd">Override end</Label>
              <Input id="overrideEnd" type="time" value={form.overrideEndTime} onChange={(event) => setForm((current) => ({ ...current, overrideEndTime: event.target.value }))} required={Boolean(form.overrideStartTime)} />
            </div>
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="exceptionReason">Reason</Label>
          <Textarea id="exceptionReason" rows={2} value={form.reason} onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))} />
        </div>

        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" disabled={saving} onClick={() => setFormOpen(false)}>Cancel</Button><Button type="submit" disabled={saving || Boolean(loadError) || Boolean(form.overrideStartTime && form.overrideEndTime && form.overrideStartTime >= form.overrideEndTime)}>{saving ? "Saving..." : "Save exception"}</Button></div>
      </form></DetailModal> : null}
    </div>
  );
}

export function ConsultantAvailabilityPreviewPageView() {
  const [previewDate, setPreviewDate] = useState("");
  const [requestedDate, setRequestedDate] = useState("");
  const { data: profileData, error: profileError, refetch: refetchProfile } = useQuery(MY_PROVIDER_PROFILE_QUERY, { fetchPolicy: "network-only" });
  const [fetchSlots, { data, loading, error: slotsError }] = useLazyQuery<{ availableSlots: Slot[] }>(PREVIEW_SLOTS_QUERY, { fetchPolicy: "network-only" });
  const providerId: string | undefined = profileData?.myProviderProfile?.id;
  const isCurrentPreview = requestedDate === previewDate && Boolean(data) && !loading && !slotsError;
  const slots = isCurrentPreview ? data?.availableSlots ?? [] : [];

  function handlePreview() {
    if (!previewDate || !providerId) return;
    setRequestedDate(previewDate);
    void fetchSlots({ variables: { providerId, date: previewDate } });
  }

  return (
    <div className="space-y-6">
      <AvailabilityHeader
        current="preview"
        title="Slot preview"
        description="See exactly what patients can book on a selected date."
      />

      <SurfaceSection>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-2">
            <Label htmlFor="previewDate">Date</Label>
          <Input id="previewDate" type="date" min={localDateInputValue()} value={previewDate} onChange={(event) => setPreviewDate(event.target.value)} />
          </div>
          <Button type="button" variant="secondary" onClick={handlePreview} disabled={!previewDate || !providerId || loading}>
            {loading ? "Loading..." : "Preview slots"}
          </Button>
        </div>
        {profileError ? <div className="mt-3"><LoadError onRetry={() => void refetchProfile()} /></div> : null}
        {!providerId && !profileError ? <p className="mt-3 text-xs text-muted">Provider profile not loaded. Preview unavailable.</p> : null}
        {slotsError ? <p className="mt-3 text-sm text-danger" role="alert">Slots could not be loaded. Check your connection and try again.</p> : null}
      </SurfaceSection>

      {isCurrentPreview ? (
        slots.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-4 text-sm text-muted">
            No available slots on this date.
          </p>
        ) : (
          <div className="rounded-lg border border-border bg-surface p-5">
            <p className="mb-3 text-sm font-medium text-text">{slots.length} available slot{slots.length === 1 ? "" : "s"}</p>
            <div className="flex flex-wrap gap-2">
              {slots.map((slot) => (
                <span key={slot.startTime} className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-1.5 text-sm font-medium text-primary">
                  {formatTime(slot.startTime)}-{formatTime(slot.endTime)}
                </span>
              ))}
            </div>
          </div>
        )
      ) : null}
    </div>
  );
}
