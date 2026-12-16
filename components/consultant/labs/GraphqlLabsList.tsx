"use client";

import { useState } from "react";
import { useQuery } from "@apollo/client";
import { FlaskConical, Search } from "lucide-react";
import { PENDING_LAB_REVIEWS_PAGE_QUERY } from "@/lib/consultant/labs-graphql";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineNotice } from "@/components/ui/inline-notice";
import { PageToolbar } from "@/components/ui/page-toolbar";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { SurfaceSection } from "@/components/ui/surface-section";
import { getGraphQLErrorMessage } from "@/features/auth/auth-context";

const PAGE_SIZE = 25;

type PendingLabReview = {
  patientName: string;
  labOrder: {
    id: string;
    status: string;
    orderedAt: string;
    encounterId: string;
    patientId: string;
    tests: { id: string; testName: string; priority: string }[];
  };
  results: { testId: string; testName: string; result: { flag: string | null; criticalFlags: { id: string; severity: string; acknowledgedAt: string | null }[] } | null }[];
};

type PendingPage = { items: PendingLabReview[]; total: number; page: number; limit: number };

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-ZM", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export function GraphqlLabsList() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading, error, refetch } = useQuery<{ pendingLabReviewsPage: PendingPage }>(
    PENDING_LAB_REVIEWS_PAGE_QUERY,
    { variables: { page, limit: PAGE_SIZE, search: search.trim() || undefined }, fetchPolicy: "cache-and-network" },
  );
  const result = data?.pendingLabReviewsPage;
  const items = result?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((result?.total ?? 0) / PAGE_SIZE));
  const columns: DataTableColumn<PendingLabReview>[] = [
    { key: "patient", header: "Patient", render: (item) => <span className="font-semibold text-ink">{item.patientName || `Patient ${item.labOrder.patientId.slice(0, 8)}`}</span> },
    { key: "tests", header: "Tests", render: (item) => <div className="min-w-52"><p className="text-sm text-text">{item.labOrder.tests.map((test) => test.testName).join(" · ") || `${item.labOrder.tests.length} tests`}</p><p className="mt-1 text-xs text-muted">{formatDate(item.labOrder.orderedAt)}</p></div> },
    { key: "priority", header: "Priority", render: (item) => item.labOrder.tests.some((test) => test.priority.toUpperCase() === "URGENT") ? <Badge variant="warning">Urgent</Badge> : <span className="text-sm text-muted">Routine</span> },
    { key: "critical", header: "Critical results", render: (item) => { const count = item.results.reduce((total, entry) => total + (entry.result?.criticalFlags.length ?? 0), 0); return count > 0 ? <Badge variant="danger">{count} critical</Badge> : <span className="text-sm text-muted">None</span>; } },
    { key: "action", header: "", className: "w-36 text-right", headerClassName: "w-36", render: (item) => <Button href={`/consultant/labs/${item.labOrder.id}`} variant="secondary" size="sm">Review order</Button> },
  ];

  return (
    <SurfaceSection className="space-y-5">
      <PageToolbar
        search={<div className="relative min-w-48"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" /><Input aria-label="Search patients or lab tests" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search patient or test" className="bg-white pl-9" /></div>}
        actions={<span className="text-sm text-muted">{result?.total ?? 0} awaiting review</span>}
      />
      {error ? <InlineNotice tone="error" action={<Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch()}>Retry</Button>}>{getGraphQLErrorMessage(error, "Could not load pending lab reviews.")}</InlineNotice> : null}
      {loading && !result ? <div className="space-y-2" aria-label="Loading lab reviews">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}</div> : null}
      {!loading && !error && items.length === 0 ? <EmptyState icon={FlaskConical} title={search.trim() ? "No matching lab orders" : "No pending lab reviews"} description="Lab orders with uploaded results will appear here for review." /> : null}
      {items.length > 0 ? <DataTable label="Pending lab reviews" rows={items} columns={columns} getRowKey={(item) => item.labOrder.id} tableClassName="min-w-[58rem] text-sm" /> : null}
      {result && items.length > 0 && pageCount > 1 ? <PaginationControls page={page} pageCount={pageCount} onPageChange={setPage} /> : null}
    </SurfaceSection>
  );
}
