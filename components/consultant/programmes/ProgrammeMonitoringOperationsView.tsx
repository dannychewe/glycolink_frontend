"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { AlertTriangle, BarChart3, CheckCircle2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineNotice } from "@/components/ui/inline-notice";
import { MetricCard, MetricStrip } from "@/components/ui/metric-strip";
import { SectionHeading } from "@/components/ui/section-heading";
import { SurfaceSection } from "@/components/ui/surface-section";
import {
  CLINIC_PROGRAMME_DASHBOARD_OVERVIEW_QUERY,
  EXCUSE_MONITORING_GAP_MUTATION,
  OPEN_MONITORING_GAPS_QUERY,
  RESOLVE_MONITORING_GAP_MUTATION,
  type ClinicProgrammeDashboardOverview,
  type MonitoringGap,
} from "@/lib/programmes/graphql";
import { Icons } from "@/components/ui/icons";
import { getGraphQLErrorMessage } from "@/lib/auth/session";
import { Textarea } from "@/components/ui/textarea";

type OverviewData = {
  clinicProgrammeDashboardOverview: ClinicProgrammeDashboardOverview;
};

type GapsData = {
  openMonitoringGaps: {
    items: MonitoringGap[];
    total: number;
  };
};

function titleCase(value: string | null | undefined) {
  if (!value) return "Unknown";
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "Not scheduled";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-ZM", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function mapError(error: unknown) {
  if (error instanceof Error) return error.message;
  return "The monitoring gap could not be updated.";
}

function formatPercent(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return "0%";
  return `${Math.round(value)}%`;
}

function GapRow({ gap, onChanged }: { gap: MonitoringGap; onChanged: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<"excuse" | "resolve" | null>(null);
  const [reason, setReason] = useState("");
  const [excuse, excuseState] = useMutation(EXCUSE_MONITORING_GAP_MUTATION);
  const [resolve, resolveState] = useMutation(RESOLVE_MONITORING_GAP_MUTATION);
  const saving = excuseState.loading || resolveState.loading;

  async function run(action: "excuse" | "resolve") {
    setError(null);
    if (!reason.trim()) return;
    try {
      await (action === "excuse" ? excuse : resolve)({
        variables: {
          gapId: gap.id,
          reason: reason.trim(),
        },
      });
      setPendingAction(null);
      setReason("");
      onChanged();
    } catch (err) {
      setError(mapError(err));
    }
  }

  return (
    <div className="px-5 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-text">{titleCase(gap.observationContext ?? gap.observationType)}</p>
            <Badge variant="warning">{titleCase(gap.status)}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            Due {formatDateTime(gap.dueAt)} · detected {formatDateTime(gap.detectedAt)}
          </p>
          <p className="mt-1 text-xs text-muted">
            {gap.consecutiveMissCount} consecutive misses · {gap.reminderAttemptCount} reminders
          </p>
          {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button type="button" size="sm" variant="secondary" disabled={saving} onClick={() => { setPendingAction("excuse"); setReason(""); setError(null); }}>
            Excuse
          </Button>
          <Button type="button" size="sm" disabled={saving} onClick={() => { setPendingAction("resolve"); setReason(""); setError(null); }}>
            Resolve
          </Button>
        </div>
      </div>
      {pendingAction ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby={`gap-action-title-${gap.id}`}
            className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-surface p-5"
            onSubmit={(event) => { event.preventDefault(); void run(pendingAction); }}
          >
            <div>
              <h3 id={`gap-action-title-${gap.id}`} className="text-base font-semibold text-text">
                {pendingAction === "excuse" ? "Excuse monitoring gap" : "Resolve monitoring gap"}
              </h3>
              <p className="mt-1 text-sm text-muted">Add a reason to keep the monitoring record clear.</p>
            </div>
            <Textarea autoFocus required value={reason} onChange={(event) => setReason(event.target.value)} placeholder={pendingAction === "excuse" ? "Reason for excusing this gap" : "Follow-up completed"} />
            {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={saving} onClick={() => setPendingAction(null)}>Cancel</Button>
              <Button type="submit" disabled={saving || !reason.trim()}>{saving ? "Saving…" : pendingAction === "excuse" ? "Confirm excuse" : "Confirm resolution"}</Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export function ProgrammeMonitoringOperationsView() {
  const overviewQuery = useQuery<OverviewData>(CLINIC_PROGRAMME_DASHBOARD_OVERVIEW_QUERY, {
    fetchPolicy: "cache-and-network",
  });
  const gapsQuery = useQuery<GapsData>(OPEN_MONITORING_GAPS_QUERY, {
    variables: { limit: 25 },
    fetchPolicy: "cache-and-network",
  });

  const overview = overviewQuery.data?.clinicProgrammeDashboardOverview;
  const gaps = gapsQuery.data?.openMonitoringGaps.items ?? [];

  if (overviewQuery.loading && !overview) {
    return <div className="space-y-5" aria-label="Loading monitoring overview"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="h-32 animate-pulse rounded-2xl bg-white" />)}</div><div className="h-72 animate-pulse rounded-2xl bg-white" /></div>;
  }

  if (overviewQuery.error || !overview) {
    return (
      <InlineNotice tone="error" action={<Button type="button" size="sm" variant="secondary" disabled={overviewQuery.loading} onClick={() => void overviewQuery.refetch()}>Try again</Button>}>
        {getGraphQLErrorMessage(overviewQuery.error, "We couldn’t load monitoring operations.")}
      </InlineNotice>
    );
  }

  return (
    <div className="min-w-0 space-y-6 [overflow-wrap:anywhere]">
      <MetricStrip>
        <MetricCard
          label="Adherence"
          value={formatPercent(overview.monitoringAdherence.adherenceRate)}
          detail={`${overview.monitoringAdherence.satisfiedWindows} satisfied windows`}
          icon={BarChart3}
          tone="primary"
        />
        <MetricCard
          label="Missed Windows"
          value={overview.monitoringAdherence.missedWindows}
          detail={`${overview.monitoringAdherence.openMonitoringGaps} open gaps`}
          icon={Icons.warning}
          tone={overview.monitoringAdherence.missedWindows > 0 ? "warning" : "success"}
        />
        <MetricCard
          label="Consecutive Misses"
          value={overview.monitoringAdherence.patientsWithConsecutiveMissedExpectations}
          detail="patients at risk"
          icon={Icons.monitoring}
          tone={overview.monitoringAdherence.patientsWithConsecutiveMissedExpectations > 0 ? "warning" : "success"}
        />
        <MetricCard
          label="Alerts From Gaps"
          value={overview.clinicalAlerts.monitoringGapWorkItems}
          detail="work queue items"
          icon={Icons.alerts}
          tone={overview.clinicalAlerts.monitoringGapWorkItems > 0 ? "warning" : "success"}
        />
      </MetricStrip>

      <SurfaceSection className="space-y-5">
        <SectionHeading
          title="Open monitoring gaps"
          description="Review missed monitoring windows and record follow-up actions."
          icon={AlertTriangle}
          action={<div className="flex items-center gap-3"><span className="rounded-full bg-warning/10 px-2.5 py-1 text-sm font-semibold tabular-nums text-warning">{gapsQuery.data?.openMonitoringGaps.total ?? gaps.length}</span><Button type="button" size="sm" variant="secondary" disabled={gapsQuery.loading} onClick={() => void gapsQuery.refetch()}><RefreshCw className="size-4" aria-hidden="true" />Refresh</Button></div>}
        />
        {gapsQuery.error ? (
          <InlineNotice tone="error" action={<Button type="button" size="sm" variant="secondary" disabled={gapsQuery.loading} onClick={() => void gapsQuery.refetch()}>Try again</Button>}>
            {getGraphQLErrorMessage(gapsQuery.error, "We couldn’t load monitoring gaps.")}
          </InlineNotice>
        ) : gapsQuery.loading && !gapsQuery.data ? (
          <div className="space-y-3">{[0, 1, 2].map((item) => <div key={item} className="h-24 animate-pulse rounded-xl bg-slate-100" />)}</div>
        ) : gaps.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="No open gaps" description="Missed glucose or vitals windows will appear here." />
        ) : (
          <div className="divide-y divide-border/70">
            {gaps.map((gap) => (
              <GapRow
                key={gap.id}
                gap={gap}
                onChanged={() => {
                  void gapsQuery.refetch();
                  void overviewQuery.refetch();
                }}
              />
            ))}
          </div>
        )}
      </SurfaceSection>
    </div>
  );
}
