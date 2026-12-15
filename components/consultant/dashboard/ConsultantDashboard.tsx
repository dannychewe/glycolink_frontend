"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@apollo/client";
import {
  ArrowRight,
  CalendarDays,
  CircleAlert,
  ClipboardList,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Panel,
  PanelEmpty,
  PanelHeader,
  PanelList,
  PanelTitle,
  StatTile,
  ViewAllLink,
} from "@/components/ui/panel";
import {
  CONSULTANT_FOLLOW_UP_QUEUE_QUERY,
  type ClinicPatientCohortRow,
  type ConsultantDashboardOverview as Overview,
  type ConsultantProgrammeBrief,
} from "@/lib/programmes/graphql";
import { CONSULTANT_DASHBOARD_QUERY } from "@/lib/consultant/dashboard-graphql";
import { cn } from "@/lib/utils/cn";
import { getGraphQLErrorMessage } from "@/lib/auth/session";

type OverviewData = { consultantDashboardOverview: Overview };
type ProgrammesData = { myCareProgrammes: ConsultantProgrammeBrief[] };
type FollowUpsData = {
  consultantFollowUpQueue: {
    items: ClinicPatientCohortRow[];
    total: number;
  };
};
type AppointmentItem = {
  patientName: string | null;
  appointment: {
    id: string;
    startsAt: string;
    endsAt: string | null;
    status: string;
    consultationType: string | null;
    patientId: string;
  };
};
type AppointmentsData = { todaysAppointments: AppointmentItem[] };
type DashboardData = OverviewData & ProgrammesData & AppointmentsData;

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleTimeString("en-ZM", { hour: "numeric", minute: "2-digit" });
}

function label(value?: string | null) {
  if (!value) return "Needs review";
  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusTone(status: string) {
  const normalized = status.toUpperCase();
  if (normalized === "IN_PROGRESS" || normalized === "CHECKED_IN")
    return "primary" as const;
  if (normalized === "CONFIRMED" || normalized === "COMPLETED")
    return "success" as const;
  if (normalized === "NO_SHOW" || normalized === "CANCELLED")
    return "danger" as const;
  return "warning" as const;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5" aria-label="Loading consultant dashboard">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-lg border border-border bg-surface"
          />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="h-72 animate-pulse rounded-lg border border-border bg-surface" />
        <div className="h-72 animate-pulse rounded-lg border border-border bg-surface" />
      </div>
    </div>
  );
}

export function ConsultantDashboard() {
  const [programmeId, setProgrammeId] = useState("");
  const dashboardQuery = useQuery<DashboardData>(
    CONSULTANT_DASHBOARD_QUERY,
    { errorPolicy: "all", fetchPolicy: "cache-and-network" },
  );

  const programmes = dashboardQuery.data?.myCareProgrammes ?? [];
  const selectedProgrammeId = programmes.some((programme) => programme.id === programmeId)
    ? programmeId
    : programmes[0]?.id ?? "";
  const followUpsQuery = useQuery<FollowUpsData>(
    CONSULTANT_FOLLOW_UP_QUEUE_QUERY,
    {
      variables: {
        programmeId: selectedProgrammeId,
        page: 1,
        limit: 5,
        orderBy: "attention",
      },
      skip: !selectedProgrammeId,
      fetchPolicy: "cache-and-network",
    },
  );
  const overview = dashboardQuery.data?.consultantDashboardOverview;
  const appointments = dashboardQuery.data?.todaysAppointments ?? [];
  const followUps = followUpsQuery.data?.consultantFollowUpQueue;

  if (dashboardQuery.loading && !overview) return <DashboardSkeleton />;
  if (!overview) {
    return (
      <Panel>
        <PanelEmpty>
          <p className="font-semibold text-text">
            Dashboard data is unavailable
          </p>
          <p role="alert" className="mt-1 text-sm">
            {getGraphQLErrorMessage(
              dashboardQuery.error,
              "We couldn’t load your dashboard data.",
            )}
          </p>
          <Button
            className="mt-4"
            size="sm"
            variant="secondary"
            onClick={() => void dashboardQuery.refetch()}
          >
            Retry
          </Button>
        </PanelEmpty>
      </Panel>
    );
  }

  return (
    <div className="min-w-0 space-y-5 [overflow-wrap:anywhere]">
      {dashboardQuery.error &&
      overview &&
      dashboardQuery.data?.myCareProgrammes &&
      dashboardQuery.data?.todaysAppointments ? (
        <div className="rounded-lg border border-warning/30 bg-warning/5 px-4 py-3 text-sm text-warning">
          Dashboard information may be out of date. Retry to refresh it.
          <button
            type="button"
            className="ml-2 font-semibold underline"
            onClick={() => void dashboardQuery.refetch()}
          >
            Retry
          </button>
        </div>
      ) : null}

      <section
        aria-label="Work summary"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatTile
          label="Consultations today"
          value={overview.todayConsultationsCount}
          sublabel={`${overview.upcomingConsultationsCount} upcoming`}
          icon={CalendarDays}
          tone="primary"
        />
        <StatTile
          label="Active patients"
          value={overview.activePatientsCount}
          sublabel="Across your assigned programmes"
          icon={Users}
        />
        <StatTile
          label="Care programmes"
          value={overview.careProgrammesCount}
          sublabel="Assigned to you"
          icon={ClipboardList}
        />
        <StatTile
          label="Needs attention"
          value={overview.patientsRequiringAttentionCount}
          sublabel={`${overview.openClinicalAlertsCount} alerts · ${overview.monitoringFollowUpsCount} monitoring · ${overview.baselinesToReviewCount} baselines`}
          icon={CircleAlert}
          tone={
            overview.patientsRequiringAttentionCount > 0 ? "warning" : "success"
          }
          tint={overview.patientsRequiringAttentionCount > 0}
        />
      </section>

      <section className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel className="min-w-0">
          <PanelHeader>
            <PanelTitle
              icon={CalendarDays}
              count={overview.todayConsultationsCount}
              countTone="primary"
            >
              Today&apos;s consultations
            </PanelTitle>
            <ViewAllLink href="/consultant/consultations">
              Open worklist
            </ViewAllLink>
          </PanelHeader>
          {dashboardQuery.error && !dashboardQuery.data?.todaysAppointments ? (
            <PanelEmpty>
              <p role="alert">
                {getGraphQLErrorMessage(
                  dashboardQuery.error,
                  "We couldn’t load today’s schedule.",
                )}
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="mt-3"
                disabled={dashboardQuery.loading}
                onClick={() => void dashboardQuery.refetch()}
              >
                Try again
              </Button>
            </PanelEmpty>
          ) : dashboardQuery.loading && appointments.length === 0 ? (
            <div className="space-y-3 p-5">
              <div className="h-10 animate-pulse rounded bg-border/50" />
              <div className="h-10 animate-pulse rounded bg-border/50" />
            </div>
          ) : appointments.length === 0 ? (
            <PanelEmpty>
              <p className="font-medium text-text">Your schedule is clear</p>
              <p className="mt-1 text-sm">
                New consultations will appear here.
              </p>
            </PanelEmpty>
          ) : (
            <PanelList>
              {appointments.map(({ appointment, patientName }) => (
                <div
                  key={appointment.id}
                  className="flex min-w-0 items-center gap-3 px-5 py-3.5"
                >
                  <span className="w-12 shrink-0 text-sm font-semibold tabular-nums text-text">
                    {formatTime(appointment.startsAt)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold leading-snug text-text">
                      {patientName || "Patient"}
                    </span>
                    <span className="block break-words text-xs leading-snug text-muted">
                      {label(appointment.consultationType)}
                    </span>
                  </span>
                  <Badge variant={statusTone(appointment.status)} className="shrink-0">
                    {label(appointment.status)}
                  </Badge>
                </div>
              ))}
            </PanelList>
          )}
          {overview.todayConsultationsCount > appointments.length ? (
            <div className="border-t border-border px-5 py-3 text-xs text-muted">
              Showing {appointments.length} of {overview.todayConsultationsCount} consultations.
            </div>
          ) : null}
        </Panel>

        <Panel className="min-w-0">
          <PanelHeader className="flex-wrap">
            <PanelTitle
              icon={CircleAlert}
              count={followUps?.total ?? 0}
              countTone="warning"
            >
              Patient follow-ups
            </PanelTitle>
            {programmes.length > 1 ? (
              <label className="sr-only" htmlFor="dashboard-programme-filter">
                Select care programme
              </label>
            ) : null}
            {programmes.length > 1 ? (
              <select
                id="dashboard-programme-filter"
                value={selectedProgrammeId}
                onChange={(event) => setProgrammeId(event.target.value)}
                className="max-w-48 rounded-md border border-border bg-surface px-2.5 py-2 text-sm text-text"
              >
                {programmes.map((programme) => (
                  <option key={programme.id} value={programme.id}>
                    {programme.name}
                  </option>
                ))}
              </select>
            ) : null}
          </PanelHeader>
          {dashboardQuery.loading && !dashboardQuery.data?.myCareProgrammes ? (
            <div className="space-y-3 p-5">
              <div className="h-10 animate-pulse rounded bg-border/50" />
              <div className="h-10 animate-pulse rounded bg-border/50" />
            </div>
          ) : dashboardQuery.error && !dashboardQuery.data?.myCareProgrammes ? (
            <PanelEmpty>
              <p role="alert" className="text-warning">
                {getGraphQLErrorMessage(
                  dashboardQuery.error,
                  "We couldn’t load your assigned programmes.",
                )}
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="mt-3"
                disabled={dashboardQuery.loading}
                onClick={() => void dashboardQuery.refetch()}
              >
                Try again
              </Button>
            </PanelEmpty>
          ) : !programmes.length ? (
            <PanelEmpty>
              <p className="font-medium text-text">
                No assigned programmes yet
              </p>
              <p className="mt-1 text-sm">
                Create a programme to start organizing patients into cohorts.
              </p>
              <Button
                href="/consultant/programmes/setup"
                size="sm"
                className="mt-4"
              >
                Create a programme
              </Button>
            </PanelEmpty>
          ) : followUpsQuery.error ? (
            <PanelEmpty>
              <p role="alert" className="text-warning">
                {getGraphQLErrorMessage(
                  followUpsQuery.error,
                  "We couldn’t load follow-ups for this programme.",
                )}
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="mt-3"
                disabled={followUpsQuery.loading}
                onClick={() => void followUpsQuery.refetch()}
              >
                Try again
              </Button>
            </PanelEmpty>
          ) : followUpsQuery.loading && !followUps ? (
            <div className="space-y-3 p-5">
              <div className="h-10 animate-pulse rounded bg-border/50" />
              <div className="h-10 animate-pulse rounded bg-border/50" />
            </div>
          ) : !followUps?.items.length ? (
            <PanelEmpty>
              <p className="font-medium text-text">
                No patients need follow-up
              </p>
              <p className="mt-1 text-sm">
                You&apos;re up to date for this programme.
              </p>
            </PanelEmpty>
          ) : (
            <PanelList>
              {followUps.items.map((patient) => (
                <Link
                  key={patient.enrolmentId}
                  href={`/consultant/patients/${patient.patientId}`}
                  className="flex min-w-0 items-start gap-3 px-5 py-3.5 transition hover:bg-background"
                >
                  <span
                    className={cn(
                      "mt-1 size-2 shrink-0 rounded-full",
                      patient.highestActiveAlertSeverity
                        ? "bg-danger"
                        : "bg-warning",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold leading-snug text-text">
                      {patient.patientDisplayName}
                    </span>
                    <span className="mt-0.5 block break-words text-xs leading-snug text-muted">
                      {label(
                        patient.primaryAttentionReason ||
                          patient.attentionReasons[0],
                      )}
                    </span>
                  </span>
                  {patient.activeClinicalAlertCount > 0 ? (
                    <Badge variant="danger">
                      {patient.activeClinicalAlertCount} alert
                      {patient.activeClinicalAlertCount === 1 ? "" : "s"}
                    </Badge>
                  ) : null}
                </Link>
              ))}
            </PanelList>
          )}
          {selectedProgrammeId && (followUps?.total ?? 0) > 5 ? (
            <div className="border-t border-border px-5 py-3">
              <Link
                href={`/consultant/programmes/${selectedProgrammeId}`}
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                View programme patients <ArrowRight className="size-3.5" />
              </Link>
            </div>
          ) : null}
        </Panel>
      </section>
    </div>
  );
}
