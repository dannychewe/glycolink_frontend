"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@apollo/client";
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/features/auth/auth-context";
import { getGraphQLErrorMessage } from "@/lib/auth/session";
import { CONSULTANT_CARE_PROGRAMMES_QUERY, type CareProgramme } from "@/lib/programmes/graphql";
import { hasProgrammePermission } from "@/lib/programmes/permissions";

type ProgrammesData = { myCareProgrammes: CareProgramme[] };

function mapError(error: unknown) {
  return getGraphQLErrorMessage(error, "We couldn’t complete that programme request. Please try again.");
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-ZM", { month: "short", day: "numeric", year: "numeric" });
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
  if (["ARCHIVED", "WITHDRAWN"].includes(normalized)) return "danger" as const;
  return "secondary" as const;
}
export function ProgrammesListView() {
  const router = useRouter();
  const { user } = useAuth();
  const canManage = hasProgrammePermission(user, "programme.manage");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [enrolmentFilter, setEnrolmentFilter] = useState("ALL");
  const [sort, setSort] = useState("NAME");
  const [page, setPage] = useState(1);
  const programmesQuery = useQuery<ProgrammesData>(CONSULTANT_CARE_PROGRAMMES_QUERY, {
    fetchPolicy: "cache-and-network",
    notifyOnNetworkStatusChange: true,
  });
  const programmes = programmesQuery.data?.myCareProgrammes ?? [];
  const statusTabs = [
    { key: "ALL", label: "All" },
    { key: "ACTIVE", label: "Active" },
    { key: "DRAFT", label: "Drafts" },
    { key: "PAUSED", label: "Paused" },
    { key: "ARCHIVED", label: "Archived" },
  ];
  const hasFilters = Boolean(
    search || status !== "ALL" || enrolmentFilter !== "ALL" || sort !== "NAME",
  );
  const filtered = programmes
    .filter((programme) => {
      const open = programme.status === "ACTIVE" && programme.enrolmentOpen;
      return (
        (status === "ALL" || programme.status === status) &&
        (enrolmentFilter === "ALL" || (enrolmentFilter === "OPEN" ? open : !open)) &&
        [programme.name, programme.code].some((value) =>
          value?.toLowerCase().includes(search.trim().toLowerCase()),
        )
      );
    })
    .sort((left, right) => {
      if (sort === "NEWEST")
        return right.createdAt.localeCompare(left.createdAt) || left.name.localeCompare(right.name);
      if (sort === "START")
        return (
          (left.startsAt ?? "9999-12-31").localeCompare(right.startsAt ?? "9999-12-31") ||
          left.name.localeCompare(right.name)
        );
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

  return (
    <div className="min-w-0 space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <h1 className="text-xl font-semibold text-ink">Care Programmes</h1>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            title="Refresh programmes"
            aria-label="Refresh programmes"
            disabled={programmesQuery.loading}
            onClick={() => void programmesQuery.refetch()}
          >
            <RefreshCw className="size-4" />
          </Button>
          <Button type="button" size="sm" disabled={!canManage} onClick={() => router.push("/consultant/programmes/setup")}>
            <Plus className="size-4" />
            New programme
          </Button>
        </div>
      </header>

      <div
        role="tablist"
        aria-label="Programme status"
        className="flex gap-1 overflow-x-auto border-b border-border"
      >
        {statusTabs.map((tab, index) => (
          <button
            key={tab.key}
            id={`programme-list-tab-${tab.key}`}
            role="tab"
            aria-selected={status === tab.key}
            aria-controls="programme-list-results"
            tabIndex={status === tab.key ? 0 : -1}
            type="button"
            onClick={() => {
              setStatus(tab.key);
              setPage(1);
            }}
            onKeyDown={(event) => {
              let next = index;
              if (event.key === "ArrowRight") next = (index + 1) % statusTabs.length;
              else if (event.key === "ArrowLeft")
                next = (index - 1 + statusTabs.length) % statusTabs.length;
              else if (event.key === "Home") next = 0;
              else if (event.key === "End") next = statusTabs.length - 1;
              else return;
              event.preventDefault();
              setStatus(statusTabs[next].key);
              setPage(1);
              (
                event.currentTarget.parentElement?.children[next] as HTMLButtonElement | undefined
              )?.focus();
            }}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/30 ${status === tab.key ? "border-primary text-primary" : "border-transparent text-muted hover:text-text"}`}
          >
            {tab.label}
            <span className="text-xs tabular-nums">
              {programmesQuery.loading && !programmesQuery.data
                ? "..."
                : tab.key === "ALL"
                  ? programmes.length
                  : programmes.filter((programme) => programme.status === tab.key).length}
            </span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted" />
          <Input
            aria-label="Search care programmes"
            placeholder="Search programme or code"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="pl-9"
          />
        </div>
        <Select
          aria-label="Filter by enrolment availability"
          className="w-full sm:w-48"
          value={enrolmentFilter}
          options={[
            { value: "ALL", label: "All enrolment" },
            { value: "OPEN", label: "Open enrolment" },
            { value: "CLOSED", label: "Closed enrolment" },
          ]}
          onChange={(event) => {
            setEnrolmentFilter(event.target.value);
            setPage(1);
          }}
        />
        <Select
          aria-label="Sort programmes"
          className="w-full sm:w-44"
          value={sort}
          options={[
            { value: "NAME", label: "Name: A to Z" },
            { value: "NEWEST", label: "Newest first" },
            { value: "START", label: "Start date" },
          ]}
          onChange={(event) => {
            setSort(event.target.value);
            setPage(1);
          }}
        />
        <Button
          type="button"
          size="sm"
          variant="ghost"
          title="Reset filters"
          aria-label="Reset filters"
          className="size-11 shrink-0 px-0"
          disabled={!hasFilters}
          onClick={resetFilters}
        >
          <X className="size-4" />
        </Button>
      </div>

      <section
        role="tabpanel"
        id="programme-list-results"
        aria-labelledby={`programme-list-tab-${status}`}
        aria-busy={programmesQuery.loading}
        className="min-w-0"
      >
        {programmesQuery.error ? (
          <div className="space-y-3 border-y border-border py-8 text-center">
            <p role="alert" className="text-sm text-danger">
              {mapError(programmesQuery.error)}
            </p>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={programmesQuery.loading}
              onClick={() => void programmesQuery.refetch()}
            >
              <RefreshCw className="size-4" />
              Retry
            </Button>
          </div>
        ) : programmesQuery.loading && !programmesQuery.data ? (
          <div
            className="space-y-3 border-y border-border py-6"
            aria-label="Loading care programmes"
          >
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="h-12 animate-pulse bg-border/30" />
            ))}
          </div>
        ) : visibleProgrammes.length === 0 ? (
          <div className="space-y-3 border-y border-border py-12 text-center">
            <p className="text-sm text-muted">
              {programmes.length === 0
                ? "No care programmes yet."
                : "No programmes match these filters."}
            </p>
            {programmes.length > 0 && hasFilters ? (
              <Button type="button" size="sm" variant="secondary" onClick={resetFilters}>
                Clear filters
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="divide-y divide-border border-y border-border bg-surface xl:hidden" role="region" aria-label="Care programmes">
              {visibleProgrammes.map((programme) => (
                <article key={programme.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Button href={`/consultant/programmes/${programme.id}`} variant="ghost" size="sm" className="h-auto max-w-full justify-start whitespace-normal break-words p-0 text-left font-semibold leading-5 text-ink hover:bg-transparent hover:text-primary hover:underline">{programme.name}</Button>
                      <p className="mt-1 break-words font-mono text-xs text-muted">{programme.code}</p>
                    </div>
                    <Badge variant={statusVariant(programme.status)} className="shrink-0 rounded-md px-2 py-1 tracking-normal">{titleCase(programme.status)}</Badge>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-4">
                    <div><dt className="text-muted">Starts</dt><dd className="mt-1 tabular-nums text-text">{programme.startsAt ? formatDate(programme.startsAt) : "Not set"}</dd></div>
                    <div><dt className="text-muted">Ends</dt><dd className="mt-1 tabular-nums text-text">{programme.endsAt ? formatDate(programme.endsAt) : "Not set"}</dd></div>
                    <div><dt className="text-muted">Duration</dt><dd className="mt-1 text-text">{programme.defaultDurationDays ? `${programme.defaultDurationDays} days` : "Open-ended"}</dd></div>
                    <div><dt className="text-muted">Enrolment</dt><dd className={programme.status === "ACTIVE" && programme.enrolmentOpen ? "mt-1 font-medium text-success" : "mt-1 text-muted"}>{programme.status === "ACTIVE" && programme.enrolmentOpen ? "Open" : "Closed"}</dd></div>
                  </dl>
                  <div className="flex justify-end"><Button href={`/consultant/programmes/${programme.id}`} variant="secondary" size="sm">View details</Button></div>
                </article>
              ))}
            </div>
            <div className="hidden overflow-x-auto border-y border-border bg-surface xl:block" role="region" aria-label="Care programmes" tabIndex={0}>
              <table className="w-full min-w-[760px] table-fixed text-left text-sm">
                <thead className="bg-background text-xs font-semibold uppercase tracking-wide text-muted">
                  <tr><th scope="col" className="w-[28%] px-4 py-3">Programme</th><th scope="col" className="px-3 py-3">Status</th><th scope="col" className="px-3 py-3">Starts</th><th scope="col" className="px-3 py-3">Ends</th><th scope="col" className="px-3 py-3">Duration</th><th scope="col" className="px-3 py-3">Enrolment</th><th scope="col" className="px-3 py-3 text-right">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleProgrammes.map((programme) => <tr key={programme.id} className="align-middle hover:bg-background/70"><th scope="row" className="px-4 py-3 text-left font-medium"><Button href={`/consultant/programmes/${programme.id}`} variant="ghost" size="sm" className="h-auto max-w-full justify-start whitespace-normal break-words p-0 text-left font-semibold leading-5 text-ink hover:bg-transparent hover:text-primary hover:underline">{programme.name}</Button><p className="mt-1 break-all font-mono text-xs font-normal text-muted">{programme.code}</p></th><td className="px-3 py-3"><Badge variant={statusVariant(programme.status)} className="rounded-md px-2 py-1 tracking-normal">{titleCase(programme.status)}</Badge></td><td className="px-3 py-3 tabular-nums text-text">{programme.startsAt ? formatDate(programme.startsAt) : "Not set"}</td><td className="px-3 py-3 tabular-nums text-text">{programme.endsAt ? formatDate(programme.endsAt) : "Not set"}</td><td className="px-3 py-3 text-text">{programme.defaultDurationDays ? `${programme.defaultDurationDays} days` : "Open-ended"}</td><td className={programme.status === "ACTIVE" && programme.enrolmentOpen ? "px-3 py-3 font-medium text-success" : "px-3 py-3 text-muted"}>{programme.status === "ACTIVE" && programme.enrolmentOpen ? "Open" : "Closed"}</td><td className="px-3 py-3 text-right"><Button href={`/consultant/programmes/${programme.id}`} variant="secondary" size="sm">View</Button></td></tr>)}
                </tbody>
              </table>
            </div>
          </>
        )}
        {!programmesQuery.error && programmesQuery.data ? (
          <footer className="flex flex-wrap items-center justify-between gap-3 py-3">
            <p className="text-xs text-muted">
              {filtered.length
                ? `${offset + 1}-${Math.min(offset + pageSize, filtered.length)} of ${filtered.length} programmes`
                : "0 programmes"}
            </p>
            {totalPages > 1 ? (
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  title="Previous page"
                  aria-label="Previous page"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <span className="text-xs tabular-nums text-muted">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  title="Next page"
                  aria-label="Next page"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            ) : null}
          </footer>
        ) : null}
      </section>

    </div>
  );
}


