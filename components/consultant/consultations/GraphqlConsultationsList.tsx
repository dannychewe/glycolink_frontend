"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@apollo/client";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

const VIEW_LABELS: Record<WorklistView, string> = {
  TODAY: "Today’s consultations",
  OPEN: "Open encounters",
  HISTORY: "Finalized consultations",
};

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
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function encounterTone(status: string | null) {
  const normalized = status?.toUpperCase();
  if (normalized === "FINALIZED") return "success" as const;
  if (normalized === "DRAFT" || normalized === "IN_PROGRESS" || normalized === "PAUSED") return "primary" as const;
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
      <Button type="button" size="sm" disabled={loading} onClick={() => void handleStart()} className="gap-1.5">
        <Play className="size-3.5" />
        {loading ? "Starting…" : "Start encounter"}
      </Button>
      {error ? <p role="alert" className="max-w-64 text-right text-xs text-danger">{error}</p> : null}
    </div>
  );
}

function WorklistSkeleton() {
  return (
    <div className="space-y-2" aria-label="Loading consultations">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="h-20 animate-pulse rounded-lg border border-border bg-surface" />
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

  return (
    <section className="space-y-4" aria-label="Consultation worklist">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <label htmlFor="consultation-worklist-view" className="block text-sm font-medium text-text">
            View
          </label>
          <select
            id="consultation-worklist-view"
            value={view}
            onChange={(event) => changeView(event.target.value as WorklistView)}
            className="h-10 min-w-56 rounded-lg border border-border bg-surface px-3 text-sm text-text"
          >
            {(Object.keys(VIEW_LABELS) as WorklistView[]).map((key) => (
              <option key={key} value={key}>{VIEW_LABELS[key]}</option>
            ))}
          </select>
        </div>
        {worklist ? <p className="text-sm text-muted">{worklist.total} {worklist.total === 1 ? "result" : "results"}</p> : null}
      </div>

      {error && !worklist ? (
        <div className="rounded-lg border border-danger/20 bg-danger/5 px-5 py-5 text-center">
          <p role="alert" className="text-sm text-danger">{getGraphQLErrorMessage(error, "We couldn’t load consultations.")}</p>
          <Button type="button" size="sm" variant="secondary" className="mt-3" disabled={loading} onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : loading && !worklist ? (
        <WorklistSkeleton />
      ) : error && worklist ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/30 bg-warning/5 px-4 py-3 text-sm text-warning">
          <p role="alert">Showing saved results. We couldn’t refresh this worklist.</p>
          <Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      ) : null}

      {!loading && worklist && items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-surface px-6 py-12 text-center">
          <p className="text-base font-medium text-text">No {VIEW_LABELS[view].toLowerCase()}</p>
          <p className="mt-1 text-sm text-muted">
            {view === "TODAY" ? "There are no appointments scheduled for today." : view === "OPEN" ? "There are no open encounters to continue." : "Finalized encounters will appear here."}
          </p>
        </div>
      ) : null}

      {items.length > 0 ? (
        <div className="overflow-hidden rounded-lg border border-border bg-surface divide-y divide-border">
          {items.map((item) => {
            const encounterId = item.encounterId;
            const status = item.encounterStatus ?? item.appointmentStatus;
            const date = item.encounterFinalizedAt ?? item.encounterStartedAt ?? item.startsAt;

            return (
              <div key={encounterId ?? item.appointmentId} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-sm font-semibold text-text">{item.patientName}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" />{formatDateTime(date)}</span>
                    <span>{formatStatus(item.encounterType ?? item.consultationType)}</span>
                    {view === "TODAY" && item.encounterId ? <span>Encounter {formatStatus(item.encounterStatus)}</span> : null}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <Badge variant={encounterTone(item.encounterStatus)}>{formatStatus(status)}</Badge>
                  {encounterId ? (
                    <Button href={view === "HISTORY" || item.encounterStatus === "FINALIZED" ? `/consultant/consultations/${encounterId}/summary` : `/consultant/consultations/${encounterId}`} variant="secondary" size="sm" className="gap-1.5">
                      {view === "HISTORY" || item.encounterStatus === "FINALIZED" ? "View summary" : "Open encounter"}
                      <ArrowRight className="size-3.5" />
                    </Button>
                  ) : canStartEncounter(item.appointmentStatus) ? (
                    <StartEncounterButton appointmentId={item.appointmentId} />
                  ) : (
                    <span className="max-w-64 text-right text-xs text-muted">Start is available after confirmation or check-in.</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {worklist && totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <Button type="button" size="sm" variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>
            <ChevronLeft className="size-4" /> Previous
          </Button>
          <span className="text-sm text-muted">Page {page} of {totalPages}</span>
          <Button type="button" size="sm" variant="secondary" disabled={page >= totalPages || loading} onClick={() => setPage((current) => current + 1)}>
            Next <ChevronRight className="size-4" />
          </Button>
        </div>
      ) : null}
    </section>
  );
}
