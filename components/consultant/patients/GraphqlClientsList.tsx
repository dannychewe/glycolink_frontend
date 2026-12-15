"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@apollo/client";
import {
  AlertCircle,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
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
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { WorkspaceTabs } from "@/components/ui/workspace-tabs";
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
    <li className="space-y-4 border-b border-border px-4 py-4 last:border-b-0 sm:px-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {invited ? (
            <p className="break-words font-semibold text-ink">{name}</p>
          ) : (
            <Link href={`/consultant/patients/${client.patientId}`} className="break-words font-semibold text-ink hover:text-primary hover:underline focus-visible:outline-primary">{name}</Link>
          )}
          {client.email ? <p className="mt-1 break-words text-xs text-muted">{client.email}</p> : null}
          {client.phone ? <p className="mt-1 text-xs text-muted">{client.phone}</p> : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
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
      <dl className="grid grid-cols-2 gap-3 text-xs sm:max-w-md">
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
  const hasMore = clients.length > pageSize;
  const total = pageResult?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const tabs: { key: PatientFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "attention", label: "Needs attention" },
    { key: "setup", label: "Pending setup" },
    { key: "invites", label: "Invitations" },
  ];

  return (
    <div className="min-w-0 space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <h1 className="text-xl font-semibold text-ink">Patients</h1>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={query.loading}
            title="Refresh patients"
            aria-label="Refresh patients"
            onClick={() => void query.refetch()}
          >
            <RefreshCw className="size-4" />
          </Button>
          <Button type="button" size="sm" onClick={() => setShowInvite(true)}>
            <UserPlus className="size-4" />
            Invite patient
          </Button>
        </div>
      </header>
      <WorkspaceTabs
        id="patients-list"
        label="Patient filters"
        value={filter}
        onChange={(value) => {
          setFilter(value);
          setPage(0);
        }}
        tabs={tabs}
      />
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted" />
          <Input
            type="search"
            aria-label="Search patients"
            placeholder="Search name, email, or phone"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          aria-label="Sort patients"
          className="w-full sm:w-48"
          value={sort}
          onChange={(event) => {
            setSort(event.target.value);
            setPage(0);
          }}
          options={[
            { value: "name", label: "Name: A to Z" },
            { value: "next", label: "Next appointment" },
          ]}
        />
      </div>
      {tabs.map((tab) => (
        <section
          key={tab.key}
          role="tabpanel"
          id={`patients-list-panel-${tab.key}`}
          aria-labelledby={`patients-list-tab-${tab.key}`}
          hidden={filter !== tab.key}
          aria-busy={query.loading}
        >
          {filter === tab.key ? (
            <>
              {query.error ? (
                <div className="space-y-3 border-y border-border py-8 text-center">
                  <p role="alert" className="text-sm text-danger">
                    {getGraphQLErrorMessage(query.error, "We couldn’t load patients. Please try again.")}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void query.refetch()}
                  >
                    <RefreshCw className="size-4" />
                    Retry
                  </Button>
                </div>
              ) : query.loading && !query.data ? (
                <div className="space-y-3 py-6" aria-label="Loading patients">
                  {[0, 1, 2, 3].map((row) => (
                    <div
                      key={row}
                      className="h-16 animate-pulse bg-border/30"
                    />
                  ))}
                </div>
              ) : !visible.length ? (
                <p className="border-y border-border py-12 text-center text-sm text-muted">
                  {search || filter !== "all"
                    ? "No patients match these filters."
                    : "No patients yet. Invite a patient to get started."}
                </p>
              ) : (
                <div role="region" aria-label="Patients" className="border-y border-border bg-surface">
                  <ul aria-label="Patients matching the selected filters">
                    {visible.map((client) => <ClientRow key={client.patientId} client={client} />)}
                  </ul>
                </div>
              )}
              {!query.error && query.data ? (
                <footer className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <p className="text-xs text-muted">
                    {total
                      ? `${page * pageSize + 1}-${page * pageSize + visible.length} of ${total} patients`
                      : "0 patients"}
                  </p>
                  {pageCount > 1 ? (
                    <div className="flex items-center gap-3">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        title="Previous page"
                        aria-label="Previous page"
                        disabled={page === 0}
                        onClick={() => setPage((value) => Math.max(0, value - 1))}
                      >
                        <ChevronLeft className="size-4" />
                      </Button>
                      <span className="text-xs tabular-nums text-muted">
                        Page {page + 1} of {pageCount}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        title="Next page"
                        aria-label="Next page"
                        disabled={!hasMore}
                        onClick={() => setPage((value) => value + 1)}
                      >
                        <ChevronRight className="size-4" />
                      </Button>
                    </div>
                  ) : null}
                </footer>
              ) : null}
            </>
          ) : null}
        </section>
      ))}
      {showInvite ? <InviteModal onClose={() => setShowInvite(false)} /> : null}
    </div>
  );
}
