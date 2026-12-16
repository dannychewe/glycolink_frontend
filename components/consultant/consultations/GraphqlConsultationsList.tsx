"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@apollo/client";
import { ArrowRight, CalendarDays, Play, RefreshCw, Stethoscope } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineNotice } from "@/components/ui/inline-notice";
import { PageToolbar } from "@/components/ui/page-toolbar";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { SurfaceSection } from "@/components/ui/surface-section";
import { CONSULTANT_CONSULTATION_WORKLIST_QUERY, START_ENCOUNTER_MUTATION } from "@/lib/consultant/consultation-graphql";
import { getGraphQLErrorMessage } from "@/features/auth/auth-context";

type WorklistView = "TODAY" | "OPEN" | "HISTORY";

type WorklistItem = {
  appointmentId: string;
  encounterId: string | null;
  patientName: string;
  startsAt: string;
  consultationType: string;
  appointmentStatus: string;
  encounterType: string | null;
  encounterStatus: string | null;
  encounterStartedAt: string | null;
  encounterFinalizedAt: string | null;
};

type WorklistData = {
  consultantConsultationWorklist: {
    items: WorklistItem[];
    total: number;
    page: number;
    limit: number;
  };
};

const VIEWS: ReadonlyArray<{ key: WorklistView; label: string }> = [
  { key: "TODAY", label: "Today" },
  { key: "OPEN", label: "Open encounters" },
  { key: "HISTORY", label: "History" },
];

function canStartEncounter(status: string) {
  return ["CONFIRMED", "CHECKED_IN"].includes(status.trim().toUpperCase());
}

function formatStatus(status: string | null) {
  if (!status) return "Not started";
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-ZM", {
    timeZone: "Africa/Lusaka",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function statusTone(status: string | null) {
  const normalized = status?.toUpperCase();
  if (normalized === "FINALIZED" || normalized === "COMPLETED") return "success" as const;
  if (["DRAFT", "IN_PROGRESS", "CHECKED_IN", "CONFIRMED"].includes(normalized ?? "")) return "primary" as const;
  if (["PAUSED", "PENDING", "SCHEDULED"].includes(normalized ?? "")) return "warning" as const;
  if (["CANCELLED", "NO_SHOW", "RESCHEDULED"].includes(normalized ?? "")) return "danger" as const;
  return "secondary" as const;
}

function StartEncounterButton({ appointmentId }: { appointmentId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [startEncounter, { loading }] = useMutation(START_ENCOUNTER_MUTATION);

  async function handleStart() {
    setError(null);
    try {
      const result = await startEncounter({ variables: { appointmentId } });
      const encounterId = result.data?.startEncounter?.encounter?.id;
      if (encounterId) router.push(`/consultant/consultations/${encounterId}`);
    } catch (startError) {
      setError(getGraphQLErrorMessage(startError, "Unable to start encounter. Please try again."));
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" size="sm" disabled={loading} onClick={() => void handleStart()}>
        <Play className="size-3.5" aria-hidden="true" />
        {loading ? "Starting…" : "Start encounter"}
      </Button>
      {error ? <p role="alert" className="max-w-64 text-right text-xs text-danger">{error}</p> : null}
    </div>
  );
}

function WorklistSkeleton() {
  return (
    <div className="space-y-3 py-2" aria-label="Loading consultations">
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="h-12 animate-pulse rounded-lg bg-slate-100" />
      ))}
    </div>
  );
}

export function GraphqlConsultationsList() {
  const [view, setView] = useState<WorklistView>("TODAY");
  const [page, setPage] = useState(1);
  const { data, loading, error, refetch } = useQuery<WorklistData>(CONSULTANT_CONSULTATION_WORKLIST_QUERY, {
    variables: { view, page, limit: 25 },
    errorPolicy: "all",
    fetchPolicy: "cache-and-network",
  });

  const worklist = data?.consultantConsultationWorklist;
  const items = worklist?.items ?? [];
  const totalPages = Math.max(1, Math.ceil((worklist?.total ?? 0) / (worklist?.limit ?? 25)));

  function changeView(nextView: WorklistView) {
    setView(nextView);
    setPage(1);
  }

  async function retry() {
    try {
      await refetch();
    } catch {
      // Apollo exposes the query error to the inline notice.
    }
  }

  const columns: DataTableColumn<WorklistItem>[] = [
    {
      key: "time",
      header: "Date & time",
      className: "w-36 whitespace-nowrap text-sm tabular-nums text-text-secondary",
      render: (item) => <span className="inline-flex items-center gap-2"><CalendarDays className="size-4 text-primary" aria-hidden="true" />{formatDateTime(item.encounterFinalizedAt ?? item.encounterStartedAt ?? item.startsAt)}</span>,
    },
    {
      key: "patient",
      header: "Patient",
      render: (item) => <span className="font-semibold text-ink">{item.patientName}</span>,
    },
    {
      key: "type",
      header: "Consultation type",
      className: "text-sm text-muted",
      render: (item) => formatStatus(item.encounterType ?? item.consultationType),
    },
    {
      key: "status",
      header: "Status",
      render: (item) => {
        const status = item.encounterStatus ?? item.appointmentStatus;
        return <Badge variant={statusTone(status)}>{formatStatus(status)}</Badge>;
      },
    },
    {
      key: "action",
      header: "Actions",
      className: "w-44 text-right",
      headerClassName: "w-44",
      render: (item) => item.encounterId ? (
        <Button
          href={view === "HISTORY" || item.encounterStatus === "FINALIZED" ? `/consultant/consultations/${item.encounterId}/summary` : `/consultant/consultations/${item.encounterId}`}
          variant="secondary"
          size="sm"
        >
          {view === "HISTORY" || item.encounterStatus === "FINALIZED" ? "View summary" : "Open encounter"}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Button>
      ) : canStartEncounter(item.appointmentStatus) ? (
        <StartEncounterButton appointmentId={item.appointmentId} />
      ) : (
        <span className="text-xs text-muted">Available after confirmation or check-in</span>
      ),
    },
  ];

  return (
    <SurfaceSection className="space-y-5">
      <PageToolbar
        filters={(
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Consultation view">
            {VIEWS.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => changeView(option.key)}
                aria-pressed={view === option.key}
                className={view === option.key
                  ? "rounded-lg bg-white px-3.5 py-2 text-sm font-semibold text-primary"
                  : "rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-white/70 hover:text-slate-900"}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
        actions={(
          <>
            {worklist ? <span className="text-sm text-muted">{worklist.total} {worklist.total === 1 ? "result" : "results"}</span> : null}
            <Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void retry()}>
              <RefreshCw className="size-3.5" aria-hidden="true" />Refresh
            </Button>
          </>
        )}
      />

      {error && worklist ? (
        <InlineNotice tone="warning" action={<Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void retry()}>Retry</Button>}>
          Showing the last loaded consultations. Refresh failed.
        </InlineNotice>
      ) : null}

      {loading && !worklist ? <WorklistSkeleton /> : null}

      {error && !worklist ? (
        <EmptyState
          icon={Stethoscope}
          title="Consultations unavailable"
          description={getGraphQLErrorMessage(error, "We couldn’t load consultations.")}
          action={<Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void retry()}>Try again</Button>}
        />
      ) : null}

      {!loading && worklist && items.length === 0 ? (
        <EmptyState
          icon={Stethoscope}
          title={view === "TODAY" ? "Your schedule is clear" : view === "OPEN" ? "No open encounters" : "No finalized consultations"}
          description={view === "TODAY" ? "Consultations scheduled for today will appear here." : view === "OPEN" ? "There are no open encounters to continue." : "Finalized consultations will appear here."}
        />
      ) : null}

      {items.length > 0 ? (
        <DataTable
          label={`${VIEWS.find((option) => option.key === view)?.label ?? "Consultation"} worklist`}
          rows={items}
          columns={columns}
          getRowKey={(item) => item.encounterId ?? item.appointmentId}
          tableClassName="min-w-[58rem]"
        />
      ) : null}

      {worklist && totalPages > 1 ? (
        <PaginationControls page={page} pageCount={totalPages} onPageChange={setPage} />
      ) : null}
    </SurfaceSection>
  );
}
