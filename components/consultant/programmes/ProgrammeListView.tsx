"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@apollo/client";
import { ArrowUpRight, CalendarDays, Plus, RefreshCw, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineNotice } from "@/components/ui/inline-notice";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { PageToolbar } from "@/components/ui/page-toolbar";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { Select } from "@/components/ui/select";
import { SurfaceSection } from "@/components/ui/surface-section";
import { useAuth } from "@/features/auth/auth-context";
import { getGraphQLErrorMessage } from "@/lib/auth/session";
import { CONSULTANT_CARE_PROGRAMMES_QUERY, type CareProgramme } from "@/lib/programmes/graphql";
import { hasProgrammePermission } from "@/lib/programmes/permissions";

type ProgrammesData = { myCareProgrammes: CareProgramme[] };
type ProgrammeStatus = "ALL" | "ACTIVE" | "DRAFT" | "PAUSED" | "ARCHIVED";

const STATUS_TABS: ReadonlyArray<{ key: ProgrammeStatus; label: string }> = [
  { key: "ALL", label: "All programmes" },
  { key: "ACTIVE", label: "Active" },
  { key: "DRAFT", label: "Drafts" },
  { key: "PAUSED", label: "Paused" },
  { key: "ARCHIVED", label: "Archived" },
];

function formatDate(value: string | null | undefined) {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-ZM", { timeZone: "Africa/Lusaka", month: "short", day: "numeric", year: "numeric" });
}

function titleCase(value: string | null | undefined) {
  if (!value) return "Unknown";
  return value.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}

function statusVariant(value: string | null | undefined) {
  const normalized = (value ?? "").toUpperCase();
  if (normalized === "ACTIVE") return "success" as const;
  if (["DRAFT", "INVITED", "PENDING_BASELINE"].includes(normalized)) return "warning" as const;
  if (normalized === "PAUSED") return "primary" as const;
  if (["ARCHIVED", "WITHDRAWN"].includes(normalized)) return "secondary" as const;
  return "secondary" as const;
}

export function ProgrammesListView() {
  const router = useRouter();
  const { user } = useAuth();
  const canManage = hasProgrammePermission(user, "programme.manage");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ProgrammeStatus>("ALL");
  const [enrolmentFilter, setEnrolmentFilter] = useState("ALL");
  const [sort, setSort] = useState("NAME");
  const [page, setPage] = useState(1);
  const programmesQuery = useQuery<ProgrammesData>(CONSULTANT_CARE_PROGRAMMES_QUERY, {
    fetchPolicy: "cache-and-network",
    notifyOnNetworkStatusChange: true,
    errorPolicy: "all",
  });
  const programmes = programmesQuery.data?.myCareProgrammes ?? [];
  const hasFilters = Boolean(search || status !== "ALL" || enrolmentFilter !== "ALL" || sort !== "NAME");

  const filtered = programmes
    .filter((programme) => {
      const open = programme.status === "ACTIVE" && programme.enrolmentOpen;
      const query = search.trim().toLowerCase();
      return (status === "ALL" || programme.status === status)
        && (enrolmentFilter === "ALL" || (enrolmentFilter === "OPEN" ? open : !open))
        && [programme.name, programme.code].some((value) => value?.toLowerCase().includes(query));
    })
    .sort((left, right) => {
      if (sort === "NEWEST") return right.createdAt.localeCompare(left.createdAt) || left.name.localeCompare(right.name);
      if (sort === "START") return (left.startsAt ?? "9999-12-31").localeCompare(right.startsAt ?? "9999-12-31") || left.name.localeCompare(right.name);
      return left.name.localeCompare(right.name);
    });

  const pageSize = 25;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const offset = (currentPage - 1) * pageSize;
  const visibleProgrammes = filtered.slice(offset, offset + pageSize);

  function resetFilters() {
    setSearch("");
    setStatus("ALL");
    setEnrolmentFilter("ALL");
    setSort("NAME");
    setPage(1);
  }

  const columns: DataTableColumn<CareProgramme>[] = [
    {
      key: "programme",
      header: "Programme",
      className: "min-w-56",
      headerClassName: "min-w-56",
      render: (programme) => (
        <div className="min-w-0">
          <Button href={`/consultant/programmes/${programme.id}`} variant="ghost" size="sm" className="h-auto max-w-full justify-start whitespace-normal p-0 text-left font-semibold leading-5 text-ink hover:bg-transparent hover:text-primary">
            {programme.name}<ArrowUpRight className="ml-1 size-3.5 shrink-0" aria-hidden="true" />
          </Button>
          <p className="mt-1 break-all font-mono text-xs text-muted">{programme.code}</p>
        </div>
      ),
    },
    { key: "status", header: "Status", render: (programme) => <Badge variant={statusVariant(programme.status)}>{titleCase(programme.status)}</Badge> },
    { key: "start", header: "Starts", className: "whitespace-nowrap text-sm tabular-nums text-muted", render: (programme) => programme.startsAt ? formatDate(programme.startsAt) : "Not set" },
    { key: "end", header: "Ends", className: "whitespace-nowrap text-sm tabular-nums text-muted", render: (programme) => programme.endsAt ? formatDate(programme.endsAt) : "Not set" },
    { key: "duration", header: "Duration", className: "whitespace-nowrap text-sm text-muted", render: (programme) => programme.defaultDurationDays ? `${programme.defaultDurationDays} days` : "Open-ended" },
    {
      key: "enrolment",
      header: "Enrolment",
      render: (programme) => programme.status === "ACTIVE" && programme.enrolmentOpen
        ? <Badge variant="success">Open</Badge>
        : <span className="text-sm text-muted">Closed</span>,
    },
    { key: "action", header: "", headerClassName: "w-24", className: "w-24 text-right", render: (programme) => <Button href={`/consultant/programmes/${programme.id}`} variant="secondary" size="sm">View</Button> },
  ];

  async function refresh() {
    try { await programmesQuery.refetch(); } catch { /* Query error is shown below. */ }
  }

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Care Programmes"
        description="Create programmes, manage enrolment, and keep care delivery organized."
        actions={(
          <>
            <Button type="button" size="sm" variant="secondary" disabled={programmesQuery.loading} onClick={() => void refresh()}>
              <RefreshCw className="size-4" aria-hidden="true" />Refresh
            </Button>
            <Button type="button" size="sm" disabled={!canManage} onClick={() => router.push("/consultant/programmes/setup")}>
              <Plus className="size-4" aria-hidden="true" />New programme
            </Button>
          </>
        )}
      />

      <SurfaceSection className="space-y-5 p-4 sm:p-6">
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Programme status">
          {STATUS_TABS.map((tab, index) => {
            const count = tab.key === "ALL" ? programmes.length : programmes.filter((programme) => programme.status === tab.key).length;
            return (
              <button
                key={tab.key}
                id={`programme-list-tab-${tab.key}`}
                role="tab"
                aria-selected={status === tab.key}
                aria-controls="programme-list-results"
                tabIndex={status === tab.key ? 0 : -1}
                type="button"
                onClick={() => { setStatus(tab.key); setPage(1); }}
                onKeyDown={(event) => {
                  let next = index;
                  if (event.key === "ArrowRight") next = (index + 1) % STATUS_TABS.length;
                  else if (event.key === "ArrowLeft") next = (index - 1 + STATUS_TABS.length) % STATUS_TABS.length;
                  else if (event.key === "Home") next = 0;
                  else if (event.key === "End") next = STATUS_TABS.length - 1;
                  else return;
                  event.preventDefault();
                  setStatus(STATUS_TABS[next].key);
                  setPage(1);
                  (event.currentTarget.parentElement?.children[next] as HTMLButtonElement | undefined)?.focus();
                }}
                className={status === tab.key
                  ? "flex shrink-0 items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-sm font-semibold text-primary"
                  : "flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-white/70 hover:text-slate-900"}
              >
                {tab.label}<span className="text-xs tabular-nums text-muted">{programmesQuery.loading && !programmesQuery.data ? "…" : count}</span>
              </button>
            );
          })}
        </div>

        <PageToolbar
          search={(
            <div className="relative min-w-48">
              <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted" aria-hidden="true" />
              <Input aria-label="Search care programmes" placeholder="Search programme or code" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="bg-white pl-9" />
            </div>
          )}
          filters={(
            <>
              <Select aria-label="Filter by enrolment availability" className="w-full bg-white sm:w-44" value={enrolmentFilter} options={[
                { value: "ALL", label: "All enrolment" }, { value: "OPEN", label: "Open enrolment" }, { value: "CLOSED", label: "Closed enrolment" },
              ]} onChange={(event) => { setEnrolmentFilter(event.target.value); setPage(1); }} />
              <Select aria-label="Sort programmes" className="w-full bg-white sm:w-40" value={sort} options={[
                { value: "NAME", label: "Name: A to Z" }, { value: "NEWEST", label: "Newest first" }, { value: "START", label: "Start date" },
              ]} onChange={(event) => { setSort(event.target.value); setPage(1); }} />
              {hasFilters ? <Button type="button" size="sm" variant="ghost" onClick={resetFilters}><X className="size-4" aria-hidden="true" />Clear filters</Button> : null}
            </>
          )}
          actions={programmesQuery.data ? <span className="whitespace-nowrap text-sm text-muted">{filtered.length} {filtered.length === 1 ? "programme" : "programmes"}</span> : null}
        />

        <section id="programme-list-results" role="tabpanel" aria-labelledby={`programme-list-tab-${status}`} aria-busy={programmesQuery.loading} className="min-w-0">
          {programmesQuery.error && !programmesQuery.data ? (
            <EmptyState icon={CalendarDays} title="Programmes unavailable" description={getGraphQLErrorMessage(programmesQuery.error, "We couldn’t load care programmes.")} action={<Button type="button" size="sm" variant="secondary" disabled={programmesQuery.loading} onClick={() => void refresh()}>Try again</Button>} />
          ) : null}
          {programmesQuery.error && programmesQuery.data ? (
            <InlineNotice tone="warning" action={<Button type="button" size="sm" variant="secondary" disabled={programmesQuery.loading} onClick={() => void refresh()}>Retry</Button>}>Showing the last loaded programmes. Refresh failed.</InlineNotice>
          ) : null}
          {programmesQuery.loading && !programmesQuery.data ? (
            <div className="space-y-3 py-2" aria-label="Loading care programmes">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}</div>
          ) : null}
          {!programmesQuery.error && programmesQuery.data && visibleProgrammes.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={programmes.length === 0 ? "No care programmes yet" : "No programmes match these filters"}
              description={programmes.length === 0 ? "Create a programme to organize patients and coordinate their care." : "Try changing your search or filters."}
              action={programmes.length === 0 && canManage
                ? <Button type="button" size="sm" onClick={() => router.push("/consultant/programmes/setup")}><Plus className="size-4" aria-hidden="true" />Create a programme</Button>
                : hasFilters ? <Button type="button" size="sm" variant="secondary" onClick={resetFilters}>Clear filters</Button> : null}
            />
          ) : null}
          {visibleProgrammes.length > 0 ? (
            <DataTable label="Care programmes" rows={visibleProgrammes} columns={columns} getRowKey={(programme) => programme.id} tableClassName="min-w-[62rem] text-sm" />
          ) : null}
        </section>

        {programmesQuery.data && visibleProgrammes.length > 0 ? (
          <div className="flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">Showing <span className="font-medium tabular-nums text-ink">{offset + 1}–{Math.min(offset + pageSize, filtered.length)}</span> of <span className="font-medium tabular-nums text-ink">{filtered.length}</span></p>
            {totalPages > 1 ? <PaginationControls page={currentPage} pageCount={totalPages} onPageChange={setPage} /> : null}
          </div>
        ) : null}
      </SurfaceSection>
    </div>
  );
}
