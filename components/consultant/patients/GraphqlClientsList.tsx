"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@apollo/client";
import {
  AlertCircle,
  CheckCircle,
  RefreshCw,
  Search,
  Send,
  UserPlus,
  X,
} from "lucide-react";
import {
  CONSULTANT_CLIENTS_QUERY,
  CONSULTANT_CLIENTS_PAGE_QUERY,
  INVITE_PATIENT_MUTATION,
  RESEND_PATIENT_INVITE_MUTATION,
  mapInviteError,
} from "@/lib/consultant/clients-graphql";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DetailModal } from "@/components/ui/detail-modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineNotice } from "@/components/ui/inline-notice";
import { PageHeader } from "@/components/ui/page-header";
import { PageToolbar } from "@/components/ui/page-toolbar";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { Select } from "@/components/ui/select";
import { SurfaceSection } from "@/components/ui/surface-section";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils/cn";
import { getGraphQLErrorMessage } from "@/lib/auth/session";

type ConsultantClient = {
  patientId: string;
  patientName: string | null;
  email: string | null;
  phone: string | null;
  diabetesType: string | null;
  onboardingStatus: string | null;
  profileComplete: boolean;
  lastAppointmentAt: string | null;
  nextAppointmentAt: string | null;
  activeConversationId: string | null;
  unreadMessageCount: number;
  pendingPcqCount: number;
  pendingLabReviewCount: number;
  latestAlertSeverity: string | null;
  inviteId: string | null;
  inviteStatus: "INVITED" | "ACCEPTED" | "REJECTED" | null;
};
type AlertState = { type: "success" | "error"; message: string } | null;
type PatientFilter = "all" | "attention" | "setup" | "invites";

function formatDate(value: string | null) {
  if (!value) return "None";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-ZM", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
}

function pendingInvite(client: ConsultantClient) {
  return (
    client.inviteStatus === "INVITED" || client.inviteStatus === "REJECTED"
  );
}

function formatDiabetesType(value: string | null) {
  const labels: Record<string, string> = {
    type_1: "Type 1",
    type_2: "Type 2",
    prediabetes: "Prediabetes",
    gestational: "Gestational",
  };
  return value ? (labels[value] ?? value.replace(/_/g, " ")) : "Not recorded";
}

function InlineAlert({
  alert,
  onDismiss,
}: {
  alert: AlertState;
  onDismiss: () => void;
}) {
  if (!alert) return null;
  return (
    <div
      role={alert.type === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-3 text-sm",
        alert.type === "error"
          ? "border-danger/30 bg-danger/5 text-danger"
          : "border-success/30 bg-success/5 text-success",
      )}
    >
      {alert.type === "error" ? (
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
      ) : (
        <CheckCircle className="mt-0.5 size-4 shrink-0" />
      )}
      <p className="min-w-0 flex-1 break-words">{alert.message}</p>
      <button
        type="button"
        title="Dismiss notification"
        aria-label="Dismiss notification"
        onClick={onDismiss}
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

function InviteModal({ onClose }: { onClose: () => void }) {
  const [alert, setAlert] = useState<AlertState>(null);
  const [invited, setInvited] = useState<{
    fullName: string;
    email: string;
  } | null>(null);
  const [form, setForm] = useState({
    email: "",
    fullName: "",
    phone: "",
    note: "",
  });
  const [invitePatient, { loading }] = useMutation(INVITE_PATIENT_MUTATION);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    setAlert(null);
    try {
      const result = await invitePatient({
        variables: {
          email: form.email.trim(),
          fullName: form.fullName.trim() || undefined,
          phone: form.phone.trim() || undefined,
          note: form.note.trim() || undefined,
        },
        refetchQueries: [CONSULTANT_CLIENTS_QUERY, CONSULTANT_CLIENTS_PAGE_QUERY],
      });
      const payload = result.data?.invitePatient;
      setInvited({
        fullName:
          payload?.patientProfile?.fullName ?? (form.fullName || form.email),
        email: payload?.patientProfile?.email ?? form.email,
      });
      setForm({ email: "", fullName: "", phone: "", note: "" });
    } catch (error) {
      setAlert({ type: "error", message: mapInviteError(error) });
    }
  }

  return (
    <DetailModal
      title="Invite patient"
      className="sm:max-w-xl"
      onClose={() => {
        if (!loading) onClose();
      }}
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={loading}
            onClick={onClose}
          >
            {invited ? "Done" : "Cancel"}
          </Button>
          {invited ? (
            <Button type="button" size="sm" onClick={() => setInvited(null)}>
              <UserPlus className="size-4" />
              Invite another
            </Button>
          ) : (
            <Button
              type="submit"
              form="invite-patient-form"
              size="sm"
              disabled={loading}
            >
              <Send className="size-4" />
              {loading ? "Sending..." : "Send invitation"}
            </Button>
          )}
        </div>
      }
    >
      {invited ? (
        <div className="space-y-4">
          <p
            role="status"
            className="flex items-center gap-2 text-sm font-semibold text-success"
          >
            <CheckCircle className="size-4" />
            Invite sent
          </p>
          <p className="break-words text-sm text-text">
            {invited.fullName} ({invited.email}) will receive setup instructions
            by email.
          </p>
        </div>
      ) : (
        <form
          id="invite-patient-form"
          onSubmit={(event) => void handleSubmit(event)}
          className="space-y-4"
        >
          <InlineAlert alert={alert} onDismiss={() => setAlert(null)} />
          <fieldset disabled={loading} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="inviteEmail">Email address</Label>
              <Input
                id="inviteEmail"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(event) =>
                  setForm({ ...form, email: event.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inviteFullName">Full name</Label>
              <Input
                id="inviteFullName"
                autoComplete="name"
                value={form.fullName}
                onChange={(event) =>
                  setForm({ ...form, fullName: event.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invitePhone">Phone number</Label>
              <Input
                id="invitePhone"
                type="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={(event) =>
                  setForm({ ...form, phone: event.target.value })
                }
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="inviteNote">Personal note (optional)</Label>
              <Textarea
                id="inviteNote"
                rows={3}
                value={form.note}
                onChange={(event) =>
                  setForm({ ...form, note: event.target.value })
                }
              />
            </div>
          </fieldset>
        </form>
      )}
    </DetailModal>
  );
}

function ClientRow({ client }: { client: ConsultantClient }) {
  const [resendInvite, resendState] = useMutation(RESEND_PATIENT_INVITE_MUTATION);
  const [inviteFeedback, setInviteFeedback] = useState<AlertState>(null);
  const invited = pendingInvite(client);
  const name =
    client.patientName ??
    client.email ??
    `Patient ${client.patientId.slice(0, 8)}`;

  async function handleResendInvite() {
    if (!client.inviteId || resendState.loading) return;
    setInviteFeedback(null);
    try {
      await resendInvite({ variables: { inviteId: client.inviteId } });
      setInviteFeedback({ type: "success", message: "Invitation resent." });
    } catch (error) {
      setInviteFeedback({ type: "error", message: mapInviteError(error) });
    }
  }

  return (
    <li className="space-y-4 border-b border-border/70 px-2 py-5 last:border-b-0 transition-colors hover:bg-primary/[0.02] sm:px-3">
      <div className="grid gap-4 lg:grid-cols-[minmax(14rem,1.2fr)_minmax(15rem,1fr)_auto] lg:items-center">
        <div className="min-w-0">
          {invited ? (
            <p className="break-words font-semibold text-ink">{name}</p>
          ) : (
            <Link href={`/consultant/patients/${client.patientId}`} className="break-words font-semibold text-ink hover:text-primary hover:underline focus-visible:outline-primary">{name}</Link>
          )}
          {client.email ? <p className="mt-1 break-words text-xs text-muted">{client.email}</p> : null}
          {client.phone ? <p className="mt-1 text-xs text-muted">{client.phone}</p> : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 lg:justify-end">
          <Badge className="rounded-md px-2 tracking-normal" variant={invited ? "warning" : client.profileComplete ? "success" : "secondary"}>
            {client.inviteStatus === "INVITED" ? "Invite pending" : client.inviteStatus === "REJECTED" ? "Invite declined" : client.profileComplete ? "Complete" : "Pending setup"}
          </Badge>
          {invited ? (
            <>
              <Button type="button" variant="secondary" size="sm" disabled title="Patient details are available after the invitation is accepted">View details</Button>
              <Button type="button" variant="secondary" size="sm" disabled={!client.inviteId || resendState.loading} onClick={() => void handleResendInvite()}>
                <RefreshCw className={cn("size-4", resendState.loading && "animate-spin")} />
                Resend invite
              </Button>
            </>
          ) : (
            <Button href={`/consultant/patients/${client.patientId}`} variant="secondary" size="sm" aria-label={`View details for ${name}`}>View details</Button>
          )}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs sm:max-w-2xl sm:grid-cols-4 lg:pl-1">
        <div><dt className="text-muted">Diabetes type</dt><dd className="mt-1 text-text">{formatDiabetesType(client.diabetesType)}</dd></div>
        <div><dt className="text-muted">Next appointment</dt><dd className="mt-1 tabular-nums text-text">{formatDate(client.nextAppointmentAt)}</dd></div>
        <div><dt className="text-muted">Last appointment</dt><dd className="mt-1 tabular-nums text-text">{formatDate(client.lastAppointmentAt)}</dd></div>
        {client.latestAlertSeverity || client.unreadMessageCount || client.pendingPcqCount || client.pendingLabReviewCount ? <div><dt className="text-muted">Needs attention</dt><dd className="mt-1 text-warning">{[client.latestAlertSeverity ? "Alert" : null, client.unreadMessageCount ? `${client.unreadMessageCount} unread` : null, client.pendingPcqCount ? `${client.pendingPcqCount} questionnaire` : null, client.pendingLabReviewCount ? `${client.pendingLabReviewCount} lab review` : null].filter(Boolean).join(" · ")}</dd></div> : null}
      </dl>
      {inviteFeedback ? <div className="mt-3"><InlineAlert alert={inviteFeedback} onDismiss={() => setInviteFeedback(null)} /></div> : null}
    </li>
  );
}
export function GraphqlClientsList() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filter, setFilter] = useState<PatientFilter>("all");
  const [sort, setSort] = useState("name");
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const [showInvite, setShowInvite] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(0);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);
  const query = useQuery<{
    consultantClientsPage: { items: ConsultantClient[]; total: number };
  }>(CONSULTANT_CLIENTS_PAGE_QUERY, {
    variables: {
      limit: pageSize + 1,
      offset: page * pageSize,
      search: debouncedSearch || undefined,
      filter,
      sort,
    },
    fetchPolicy: "cache-and-network",
    notifyOnNetworkStatusChange: true,
  });
  const pageResult = query.data?.consultantClientsPage;
  const clients = pageResult?.items ?? [];
  const visible = clients.slice(0, pageSize);
  const total = pageResult?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const tabs: { key: PatientFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "attention", label: "Needs attention" },
    { key: "setup", label: "Pending setup" },
    { key: "invites", label: "Invitations" },
  ];

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Patients"
        description="Search your patient roster and open a workspace to review their care."
        actions={(
          <>
            <Button type="button" size="sm" variant="secondary" disabled={query.loading} onClick={() => void query.refetch()}>
              <RefreshCw className="size-4" aria-hidden="true" />Refresh
            </Button>
            <Button type="button" size="sm" onClick={() => setShowInvite(true)}>
              <UserPlus className="size-4" aria-hidden="true" />Invite patient
            </Button>
          </>
        )}
      />

      <SurfaceSection className="space-y-5 p-4 sm:p-6">
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Patient filters">
          {tabs.map((tab, index) => (
            <button
              key={tab.key}
              id={`patients-list-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={filter === tab.key}
              aria-controls={`patients-list-panel-${tab.key}`}
              tabIndex={filter === tab.key ? 0 : -1}
              onClick={() => { setFilter(tab.key); setPage(0); }}
              onKeyDown={(event) => {
                let next = index;
                if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
                else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
                else if (event.key === "Home") next = 0;
                else if (event.key === "End") next = tabs.length - 1;
                else return;
                event.preventDefault();
                setFilter(tabs[next].key);
                setPage(0);
                (event.currentTarget.parentElement?.children[next] as HTMLButtonElement | undefined)?.focus();
              }}
              className={filter === tab.key
                ? "flex shrink-0 items-center rounded-lg bg-white px-3.5 py-2 text-sm font-semibold text-primary"
                : "flex shrink-0 items-center rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-white/70 hover:text-slate-900"}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <PageToolbar
          search={(
            <div className="relative min-w-48">
              <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted" aria-hidden="true" />
              <Input type="search" aria-label="Search patients" placeholder="Search name, email, or phone" value={search} onChange={(event) => setSearch(event.target.value)} className="bg-white pl-9" />
            </div>
          )}
          filters={(
            <Select aria-label="Sort patients" className="w-full bg-white sm:w-48" value={sort} onChange={(event) => { setSort(event.target.value); setPage(0); }} options={[
              { value: "name", label: "Name: A to Z" }, { value: "next", label: "Next appointment" },
            ]} />
          )}
          actions={query.data ? <span className="whitespace-nowrap text-sm text-muted">{total} {total === 1 ? "patient" : "patients"}</span> : null}
        />

        {query.error && !query.data ? (
          <EmptyState icon={UserPlus} title="Patients unavailable" description={getGraphQLErrorMessage(query.error, "We couldn’t load patients. Please try again.")} action={<Button type="button" size="sm" variant="secondary" disabled={query.loading} onClick={() => void query.refetch()}>Try again</Button>} />
        ) : null}
        {query.error && query.data ? (
          <InlineNotice tone="warning" action={<Button type="button" size="sm" variant="secondary" disabled={query.loading} onClick={() => void query.refetch()}>Retry</Button>}>Showing the last loaded patients. Refresh failed.</InlineNotice>
        ) : null}
        {query.loading && !query.data ? (
          <div className="space-y-3" aria-label="Loading patients">{[0, 1, 2, 3].map((row) => <div key={row} className="h-16 animate-pulse rounded-lg bg-slate-100" />)}</div>
        ) : null}
        {!query.error && query.data && !visible.length ? (
          <EmptyState
            icon={UserPlus}
            title={search || filter !== "all" ? "No patients match these filters" : "No patients yet"}
            description={search || filter !== "all" ? "Try another search or filter to find a patient." : "Invite a patient to start coordinating their care."}
            action={!search && filter === "all" ? <Button type="button" size="sm" onClick={() => setShowInvite(true)}><UserPlus className="size-4" aria-hidden="true" />Invite patient</Button> : null}
          />
        ) : null}
        {visible.length > 0 ? (
          <section role="tabpanel" id={`patients-list-panel-${filter}`} aria-labelledby={`patients-list-tab-${filter}`} aria-busy={query.loading} className="min-w-0">
            <ul aria-label="Patients matching the selected filters" className="divide-y divide-border/70">
              {visible.map((client) => <ClientRow key={client.patientId} client={client} />)}
            </ul>
          </section>
        ) : null}
        {query.data && visible.length > 0 ? (
          <div className="flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">Showing <span className="font-medium tabular-nums text-ink">{page * pageSize + 1}–{page * pageSize + visible.length}</span> of <span className="font-medium tabular-nums text-ink">{total}</span></p>
            {pageCount > 1 ? <PaginationControls page={page + 1} pageCount={pageCount} onPageChange={(nextPage) => setPage(nextPage - 1)} /> : null}
          </div>
        ) : null}
      </SurfaceSection>
      {showInvite ? <InviteModal onClose={() => setShowInvite(false)} /> : null}
    </div>
  );
}
