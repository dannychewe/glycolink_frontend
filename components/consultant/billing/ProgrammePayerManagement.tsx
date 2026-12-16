"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@apollo/client";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useAuth } from "@/features/auth/auth-context";
import { CONSULTANT_CLIENTS_QUERY } from "@/lib/consultant/clients-graphql";
import { PROGRAMME_PAYER_TYPE_OPTIONS } from "@/lib/payments/choices";
import { hasProgrammePermission } from "@/lib/programmes/permissions";
import { CREATE_PROGRAMME_PAYER_MUTATION, PROGRAMME_PAYERS_PAGE_QUERY, type ProgrammePayer } from "@/lib/programmes/graphql";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DetailModal } from "@/components/ui/detail-modal";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SearchableSelector } from "@/components/ui/searchable-selector";
import { Panel, PanelBody, PanelEmpty, PanelHeader, PanelList, PanelTitle } from "@/components/ui/panel";

const PAGE_SIZE = 25;
type ActiveFilter = "ALL" | "ACTIVE" | "INACTIVE";
type PageData = { programmePayersPage: { items: ProgrammePayer[]; total: number; page: number; limit: number } };
type ClientsData = { consultantClients: Array<{ patientId: string; patientName?: string | null; email?: string | null; phone?: string | null }> };
function title(value: string) { return value.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }

export function ProgrammePayerManagement() {
  const { user } = useAuth();
  const canManage = hasProgrammePermission(user, "billing.manage");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("ALL");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [payerPatientId, setPayerPatientId] = useState("");
  const [patientSearch, setPatientSearch] = useState("");
  const [patientSearchTerm, setPatientSearchTerm] = useState("");
  const [payerName, setPayerName] = useState("");
  const [payerType, setPayerType] = useState("patient");
  const [payerPhone, setPayerPhone] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  useEffect(() => { const timeout = window.setTimeout(() => setSearchTerm(search.trim()), 300); return () => window.clearTimeout(timeout); }, [search]);
  useEffect(() => { const timeout = window.setTimeout(() => setPatientSearchTerm(patientSearch.trim()), 250); return () => window.clearTimeout(timeout); }, [patientSearch]);
  const variables = { search: searchTerm || undefined, active: activeFilter === "ALL" ? undefined : activeFilter === "ACTIVE", page, limit: PAGE_SIZE };
  const { data, loading, error, refetch } = useQuery<PageData>(PROGRAMME_PAYERS_PAGE_QUERY, { variables, fetchPolicy: "cache-and-network", notifyOnNetworkStatusChange: true });
  const clients = useQuery<ClientsData>(CONSULTANT_CLIENTS_QUERY, { variables: { search: patientSearchTerm || undefined, limit: 50 }, skip: !isCreateOpen, fetchPolicy: "cache-and-network" });
  const [createPayer, createState] = useMutation(CREATE_PROGRAMME_PAYER_MUTATION);
  const result = data?.programmePayersPage;
  const payers = result?.items ?? [];
  const pages = Math.max(1, Math.ceil((result?.total ?? 0) / PAGE_SIZE));
  const patientOptions = (clients.data?.consultantClients ?? []).map((patient) => ({ value: patient.patientId, label: patient.patientName || patient.email || "Patient", description: [patient.email, patient.phone].filter(Boolean).join(" · ") }));

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!canManage || !payerName.trim() || (payerType === "patient" && !payerPatientId)) return;
    setErrorMessage(null);
    try {
      await createPayer({ variables: { data: {
        payerType,
        displayName: payerName.trim(),
        patientId: payerType === "patient" ? payerPatientId : undefined,
        mobileMoneyPhone: payerPhone || undefined,
        billingContactName: contactName || undefined,
        billingContactEmail: contactEmail || undefined,
        currency: "ZMW",
        active: true,
      } } });
      setIsCreateOpen(false);
      setPayerName(""); setPayerPhone(""); setPayerPatientId(""); setContactName(""); setContactEmail(""); setPayerType("patient");
      await refetch(variables);
    } catch (caught) {
      setErrorMessage(caught instanceof Error ? caught.message : "Payer could not be created.");
    }
  }

  return <>
    <Panel>
      <PanelHeader><PanelTitle count={result?.total ?? 0}>Payers</PanelTitle><Button type="button" size="sm" disabled={!canManage} onClick={() => { setErrorMessage(null); setPayerPatientId(""); setPatientSearch(""); setPayerName(""); setPayerType("patient"); setPayerPhone(""); setContactName(""); setContactEmail(""); setIsCreateOpen(true); }}><Plus className="size-4" />Add payer</Button></PanelHeader>
      <PanelBody className="space-y-4">
        <Input aria-label="Search payers" placeholder="Search payer, patient, or organization" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter payers">{(["ALL", "ACTIVE", "INACTIVE"] as const).map((filter) => <Button key={filter} type="button" size="sm" variant={activeFilter === filter ? "primary" : "ghost"} aria-pressed={activeFilter === filter} onClick={() => { setActiveFilter(filter); setPage(1); }}>{title(filter)}</Button>)}</div>
        {error && !result ? <PanelEmpty className="text-danger">Unable to load payer records. <Button type="button" size="sm" variant="secondary" onClick={() => void refetch(variables)}>Retry</Button></PanelEmpty> : null}
        {error && result ? <p role="status" className="text-sm text-warning">Showing saved payer records. The latest refresh failed.</p> : null}
        {loading && !result ? <div className="h-32 animate-pulse rounded-lg bg-border/40" /> : null}
        {!loading && !error && payers.length === 0 ? <PanelEmpty>{searchTerm ? "No payers match this search." : "No payers have been created yet."}</PanelEmpty> : null}
        {payers.length ? <PanelList>{payers.map((payer) => <Link key={payer.id} href={`/consultant/billing/payers/${payer.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-background"><span><span className="block text-sm font-semibold text-text">{payer.displayName}</span><span className="mt-1 block text-xs text-muted">{title(payer.payerType)}{payer.mobileMoneyPhone ? ` · ${payer.mobileMoneyPhone}` : ""}{payer.billingContactEmail ? ` · ${payer.billingContactEmail}` : ""}</span></span><Badge variant={payer.active ? "success" : "secondary"}>{payer.active ? "Active" : "Inactive"}</Badge></Link>)}</PanelList> : null}
        {result && pages > 1 ? <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3"><p className="text-xs text-muted">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, result.total)} of {result.total}</p><div className="flex items-center gap-2"><Button type="button" size="sm" variant="ghost" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}><ChevronLeft className="size-4" />Previous</Button><span className="text-xs text-muted">Page {page} of {pages}</span><Button type="button" size="sm" variant="ghost" disabled={page >= pages || loading} onClick={() => setPage((current) => current + 1)}>Next<ChevronRight className="size-4" /></Button></div></footer> : null}
      </PanelBody>
    </Panel>
    {isCreateOpen ? <DetailModal title="Add payer" subtitle="Create the person or organization responsible for programme invoices." onClose={() => setIsCreateOpen(false)} className="sm:max-w-2xl"><form onSubmit={handleCreate} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2">
      <label className="space-y-1.5 text-sm font-medium text-text">Payer type<Select value={payerType} onChange={(event) => { setPayerType(event.target.value); if (event.target.value !== "patient") setPayerPatientId(""); }} options={PROGRAMME_PAYER_TYPE_OPTIONS} aria-label="Payer type" /></label>
      <label className="space-y-1.5 text-sm font-medium text-text">Payer display name *<Input required value={payerName} onChange={(event) => setPayerName(event.target.value)} placeholder="e.g. Jane Banda" /></label>
      {payerType === "patient" ? <div className="sm:col-span-2"><SearchableSelector id="payer-patient" label="Patient *" value={payerPatientId} options={patientOptions} placeholder="Search patient" emptyLabel={clients.loading ? "Loading patients…" : "No patients found"} onSearchChange={setPatientSearch} onChange={setPayerPatientId} /></div> : null}
      <label className="space-y-1.5 text-sm font-medium text-text">Mobile money phone (optional)<Input value={payerPhone} onChange={(event) => setPayerPhone(event.target.value)} placeholder="e.g. +260…" /></label>
      <label className="space-y-1.5 text-sm font-medium text-text">Billing contact name (optional)<Input value={contactName} onChange={(event) => setContactName(event.target.value)} /></label>
      <label className="space-y-1.5 text-sm font-medium text-text">Billing contact email (optional)<Input type="email" value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} /></label>
    </div>{clients.error ? <p role="alert" className="text-sm text-warning">Patient choices could not be loaded. Retry after closing and reopening this form.</p> : null}{errorMessage ? <p role="alert" className="text-sm text-danger">{errorMessage}</p> : null}<div className="flex justify-end"><Button type="submit" disabled={!canManage || createState.loading || !payerName.trim() || (payerType === "patient" && !payerPatientId)}>{createState.loading ? "Saving…" : "Create payer"}</Button></div></form></DetailModal> : null}
  </>;
}
