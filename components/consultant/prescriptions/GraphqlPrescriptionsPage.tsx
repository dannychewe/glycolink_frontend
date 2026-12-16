"use client";

import { useState } from "react";
import { useQuery } from "@apollo/client";
import { Pill, Search } from "lucide-react";
import { PROVIDER_ACTIVE_MEDICATIONS_PAGE_QUERY, FREQUENCY_OPTIONS, ROUTE_OPTIONS } from "@/lib/consultant/prescriptions-graphql";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineNotice } from "@/components/ui/inline-notice";
import { PageToolbar } from "@/components/ui/page-toolbar";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { SurfaceSection } from "@/components/ui/surface-section";
import { getGraphQLErrorMessage } from "@/lib/auth/session";

const PAGE_SIZE = 25;

type ActiveMedication = {
  id: string;
  prescriptionId: string | null;
  encounterId: string;
  patientId: string;
  patientName: string;
  drugName: string;
  dosage: string | null;
  frequency: string | null;
  duration: number | null;
  route: string | null;
  instructions: string | null;
  status: string;
  issuedAt: string;
};

type ActiveMedicationPage = {
  items: ActiveMedication[];
  total: number;
  page: number;
  limit: number;
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-ZM", { month: "short", day: "numeric", year: "numeric" });
}

function formatFrequency(value: string | null) {
  if (!value) return "Frequency not set";
  return FREQUENCY_OPTIONS.find((option) => option.value === value.toUpperCase())?.label ?? value.replace(/_/g, " ").toLowerCase();
}

function formatRoute(value: string | null) {
  if (!value) return null;
  return ROUTE_OPTIONS.find((option) => option.value === value.toUpperCase())?.label ?? value;
}

function formatStatus(value: string) {
  return value.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function GraphqlPrescriptionsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading, error, refetch } = useQuery<{ providerActiveMedicationsPage: ActiveMedicationPage }>(
    PROVIDER_ACTIVE_MEDICATIONS_PAGE_QUERY,
    { variables: { page, limit: PAGE_SIZE, search: search.trim() || undefined }, fetchPolicy: "cache-and-network" },
  );
  const result = data?.providerActiveMedicationsPage;
  const medications = result?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((result?.total ?? 0) / PAGE_SIZE));
  const columns: DataTableColumn<ActiveMedication>[] = [
    { key: "medicine", header: "Medication", render: (item) => <div><p className="font-semibold text-ink">{item.drugName}</p><p className="mt-1 text-xs text-muted">{item.dosage || "Dose not set"}{item.duration ? ` · ${item.duration} days` : ""}</p></div> },
    { key: "patient", header: "Patient", render: (item) => <span className="font-medium text-text">{item.patientName}</span> },
    { key: "schedule", header: "Schedule", className: "text-sm text-muted", render: (item) => <div><p>{formatFrequency(item.frequency)}</p>{item.route ? <p className="mt-1 text-xs">{formatRoute(item.route)}</p> : null}</div> },
    { key: "status", header: "Status", render: (item) => <Badge variant="success">{formatStatus(item.status)}</Badge> },
    { key: "issued", header: "Issued", className: "whitespace-nowrap text-sm tabular-nums text-muted", render: (item) => formatDate(item.issuedAt) },
    { key: "action", header: "", className: "w-40 text-right", headerClassName: "w-40", render: (item) => <Button href={`/consultant/consultations/${item.encounterId}`} variant="secondary" size="sm">View encounter</Button> },
  ];

  return (
    <SurfaceSection className="space-y-5">
      <PageToolbar
        search={<div className="relative min-w-48"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" /><Input aria-label="Search medications or patients" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search patient or medication" className="bg-white pl-9" /></div>}
        actions={<><span className="text-sm text-muted">{result?.total ?? 0} active medications</span><Button href="/consultant/consultations" variant="secondary" size="sm">Go to consultations</Button></>}
      />
      {error ? <InlineNotice tone="error" action={<Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch()}>Retry</Button>}>{getGraphQLErrorMessage(error, "Could not load prescriptions.")}</InlineNotice> : null}
      {loading && !result ? <div className="space-y-2" aria-label="Loading prescriptions">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}</div> : null}
      {!loading && !error && medications.length === 0 ? <EmptyState icon={Pill} title={search.trim() ? "No matching medications" : "No active medications"} description="Prescriptions issued from finalized encounters will appear here." /> : null}
      {medications.length > 0 ? <DataTable label="Active medication orders" rows={medications} columns={columns} getRowKey={(item) => item.id} tableClassName="min-w-[58rem] text-sm" /> : null}
      {result && medications.length > 0 && pageCount > 1 ? <PaginationControls page={page} pageCount={pageCount} onPageChange={setPage} /> : null}
    </SurfaceSection>
  );
}
