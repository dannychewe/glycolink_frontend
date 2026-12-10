"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { ArrowLeft, Mail, Search, UserPlus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DetailModal } from "@/components/ui/detail-modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel, PanelBody, PanelEmpty, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { useAuth } from "@/features/auth/auth-context";
import { getGraphQLErrorMessage } from "@/lib/auth/session";
import {
  APPROVE_PROVIDER_ORGANIZATION_INVITE_MUTATION,
  INVITE_PROVIDER_TO_ORGANIZATION_MUTATION,
  NAJE_ADMIN_ORGANIZATION_QUERY,
  NAJE_CONSULTANTS_QUERY,
  ORGANIZATION_PROVIDER_INVITES_QUERY,
  REJECT_PROVIDER_ORGANIZATION_INVITE_MUTATION,
} from "@/lib/consultant/organization-graphql";

type NajeConsultant = {
  id: string;
  displayName: string;
  email: string;
  lifecycleStatus: string;
  verificationStatus: string;
  tenantRole: string;
  membershipStatus: string;
};
type Invite = {
  id: string;
  status: string;
  invitedEmail: string;
  note?: string | null;
  invitedProvider?: { id: string; displayName: string } | null;
  acceptedAt?: string | null;
  expiresAt?: string | null;
};
type DirectoryData = { najeConsultants: NajeConsultant[] };
type OrganizationData = { adminOrganizations: { items: Array<{ id: string; name: string }> } };
type InviteData = { organizationProviderInvites: Invite[] };

function statusLabel(status: string) {
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function NajeConsultantsPage() {
  const [search, setSearch] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const { user } = useAuth();
  const tenantId = user?.clinicAccess?.memberships?.find((membership) => membership.scope === "tenant" && membership.status === "active")?.tenantId;
  const organizationQuery = useQuery<OrganizationData>(NAJE_ADMIN_ORGANIZATION_QUERY, { fetchPolicy: "network-only" });
  const organizationId = organizationQuery.data?.adminOrganizations.items[0]?.id;
  const directoryQuery = useQuery<DirectoryData>(NAJE_CONSULTANTS_QUERY, {
    variables: { search: search.trim() || undefined },
    fetchPolicy: "network-only",
  });
  const [inviteConsultant, { loading: inviting }] = useMutation(INVITE_PROVIDER_TO_ORGANIZATION_MUTATION);
  const consultants = directoryQuery.data?.najeConsultants ?? [];
  const isAdmin = Boolean(user?.isStaff || user?.isSuperuser || user?.clinicAccess?.memberships?.some((membership) => membership.scope === "tenant" && membership.status === "active" && ["owner", "admin"].includes((membership.role ?? "").toLowerCase())));
  const hint = useMemo(() => tenantId ? "Naje Health team directory" : "Your account has no active Naje Health tenant membership.", [tenantId]);

  async function submitInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    if (!organizationId) {
      setMessage({ type: "error", text: "The Naje Health organization could not be loaded. Refresh and try again." });
      return;
    }
    try {
      await inviteConsultant({ variables: { organizationId, email: email.trim(), note: note.trim() || undefined } });
      setEmail("");
      setNote("");
      setInviteOpen(false);
      setMessage({ type: "success", text: "Invitation sent. The consultant must accept before you approve their access." });
    } catch (error) {
      setMessage({ type: "error", text: getGraphQLErrorMessage(error, "The invitation could not be sent.") });
    }
  }

  if (!isAdmin) {
    return <Panel><PanelBody><p role="alert" className="text-sm text-danger">Naje Health owner or admin access is required to manage consultants.</p></PanelBody></Panel>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Naje Health administration</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text">Consultants</h1>
          <p className="mt-1 text-sm text-muted">Manage the consultants who provide care through Naje Health.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button href="/consultant/consultants/invitations" variant="secondary"><Mail className="size-4" />Invitations</Button>
          <Button type="button" onClick={() => { setMessage(null); setInviteOpen(true); }}><UserPlus className="size-4" />Invite consultant</Button>
        </div>
      </header>

      {message ? <p role={message.type === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${message.type === "error" ? "border-danger/30 bg-danger/5 text-danger" : "border-primary/20 bg-primary/5 text-text"}`}>{message.text}</p> : null}
      {directoryQuery.error || organizationQuery.error ? <Panel><PanelBody><div className="space-y-3"><p role="alert" className="text-sm text-danger">{getGraphQLErrorMessage(directoryQuery.error ?? organizationQuery.error, "Consultant information could not be loaded.")}</p><Button type="button" variant="secondary" onClick={() => { void directoryQuery.refetch(); void organizationQuery.refetch(); }}>Try again</Button></div></PanelBody></Panel> : null}

      <Panel>
        <PanelHeader><PanelTitle icon={Users} count={consultants.length}>Naje Health consultant directory</PanelTitle></PanelHeader>
        <PanelBody>
          <div className="mb-5 max-w-md space-y-2">
            <Label htmlFor="consultant-search">Search consultants</Label>
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" /><Input id="consultant-search" className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, email, or registration number" /></div>
          </div>
          {directoryQuery.loading && !directoryQuery.data ? <p className="py-6 text-center text-sm text-muted">Loading Naje Health consultants…</p> : consultants.length === 0 ? <PanelEmpty>{search ? "No consultants match this search." : "No consultant profiles are registered yet. Invite a consultant to get started."}</PanelEmpty> : (
            <ul className="divide-y divide-border">
              {consultants.map((consultant) => (
                <li key={consultant.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0"><h2 className="truncate font-medium text-text">{consultant.displayName}</h2><p className="mt-1 truncate text-sm text-muted">{consultant.email}</p></div>
                  <div className="flex flex-wrap gap-2"><Badge variant={consultant.membershipStatus.toLowerCase() === "active" ? "success" : "warning"}>{statusLabel(consultant.membershipStatus)} access</Badge><Badge variant="secondary">{statusLabel(consultant.lifecycleStatus)}</Badge><Badge variant="secondary">{statusLabel(consultant.verificationStatus)}</Badge></div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-5 border-t border-border pt-4 text-xs text-muted">{hint}. Invitations are reviewed after the consultant accepts.</p>
        </PanelBody>
      </Panel>

      {inviteOpen ? (
        <DetailModal title="Invite consultant to Naje Health" subtitle="A consultant must accept the invite before their account is activated." onClose={() => { if (!inviting) setInviteOpen(false); }} className="sm:max-w-lg">
          <form onSubmit={(event) => void submitInvite(event)} className="space-y-4">
            <div className="space-y-2"><Label htmlFor="naje-consultant-email">Consultant email</Label><Input id="naje-consultant-email" type="email" required value={email} disabled={inviting} onChange={(event) => setEmail(event.target.value)} placeholder="consultant@example.com" /></div>
            <div className="space-y-2"><Label htmlFor="naje-consultant-note">Message <span className="font-normal text-muted">(optional)</span></Label><Input id="naje-consultant-note" value={note} disabled={inviting} onChange={(event) => setNote(event.target.value)} placeholder="A short note for the consultant" /></div>
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" disabled={inviting} onClick={() => setInviteOpen(false)}>Cancel</Button><Button type="submit" disabled={inviting || organizationQuery.loading}>{inviting ? "Sending…" : "Send invitation"}</Button></div>
          </form>
        </DetailModal>
      ) : null}
    </div>
  );
}

export function NajeConsultantInvitationsPage() {
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const organizationQuery = useQuery<OrganizationData>(NAJE_ADMIN_ORGANIZATION_QUERY, { fetchPolicy: "network-only" });
  const organizationId = organizationQuery.data?.adminOrganizations.items[0]?.id;
  const invitesQuery = useQuery<InviteData>(ORGANIZATION_PROVIDER_INVITES_QUERY, {
    variables: { organizationId, status: undefined },
    skip: !organizationId,
    fetchPolicy: "network-only",
  });
  const [approveInvite, { loading: approving }] = useMutation(APPROVE_PROVIDER_ORGANIZATION_INVITE_MUTATION);
  const [rejectInvite, { loading: rejecting }] = useMutation(REJECT_PROVIDER_ORGANIZATION_INVITE_MUTATION);
  const invites = invitesQuery.data?.organizationProviderInvites ?? [];

  async function review(invite: Invite, action: "approve" | "reject") {
    setMessage(null);
    try {
      if (action === "approve") await approveInvite({ variables: { inviteId: invite.id } });
      else await rejectInvite({ variables: { inviteId: invite.id, reason: "Invitation declined by Naje Health administrator." } });
      await invitesQuery.refetch();
      setMessage({ type: "success", text: action === "approve" ? `${invite.invitedEmail} is now part of the Naje Health team.` : `Invitation for ${invite.invitedEmail} was declined.` });
    } catch (error) {
      setMessage({ type: "error", text: getGraphQLErrorMessage(error, "The invitation could not be updated.") });
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="space-y-2"><Button href="/consultant/consultants" variant="ghost" size="sm"><ArrowLeft className="size-4" />Back to consultants</Button><div><p className="text-sm font-medium text-primary">Naje Health administration</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-text">Consultant invitations</h1><p className="mt-1 text-sm text-muted">Review accepted invitations and track invitations that are still awaiting a response.</p></div></header>
      {message ? <p role={message.type === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${message.type === "error" ? "border-danger/30 bg-danger/5 text-danger" : "border-primary/20 bg-primary/5 text-text"}`}>{message.text}</p> : null}
      {invitesQuery.error || organizationQuery.error ? <Panel><PanelBody><div className="space-y-3"><p role="alert" className="text-sm text-danger">{getGraphQLErrorMessage(invitesQuery.error ?? organizationQuery.error, "Invitations could not be loaded.")}</p><Button type="button" variant="secondary" onClick={() => { void organizationQuery.refetch(); if (organizationId) void invitesQuery.refetch(); }}>Try again</Button></div></PanelBody></Panel> : null}
      <Panel>
        <PanelHeader><PanelTitle icon={Mail} count={invites.length}>All invitations</PanelTitle></PanelHeader>
        <PanelBody>
          {invitesQuery.loading && !invitesQuery.data ? <p className="py-6 text-center text-sm text-muted">Loading invitations…</p> : invites.length === 0 ? <PanelEmpty>No consultant invitations have been sent.</PanelEmpty> : (
            <ul className="divide-y divide-border">
              {invites.map((invite) => {
                const status = invite.status.toUpperCase();
                const canReview = status === "ACCEPTED" || status === "PENDING";
                return <li key={invite.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><h2 className="truncate font-medium text-text">{invite.invitedProvider?.displayName ?? invite.invitedEmail}</h2><p className="mt-1 text-sm text-muted">{invite.invitedEmail}{invite.note ? ` · ${invite.note}` : ""}</p></div><div className="flex flex-wrap items-center gap-2"><Badge variant={status === "ACCEPTED" ? "success" : status === "PENDING" ? "warning" : "secondary"}>{statusLabel(status)}</Badge>{canReview ? <><Button type="button" size="sm" disabled={approving || rejecting || status !== "ACCEPTED"} onClick={() => void review(invite, "approve")}>Approve access</Button><Button type="button" size="sm" variant="secondary" disabled={approving || rejecting} onClick={() => void review(invite, "reject")}>Decline</Button></> : null}</div></li>;
              })}
            </ul>
          )}
        </PanelBody>
      </Panel>
    </div>
  );
}
