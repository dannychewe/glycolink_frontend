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
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { MetricCard, MetricStrip } from "@/components/ui/metric-strip";
import { SectionHeading } from "@/components/ui/section-heading";
import { SurfaceSection } from "@/components/ui/surface-section";
import { SearchableSelector } from "@/components/ui/searchable-selector";
import {
  CONSULTANT_FOLLOW_UP_QUEUE_QUERY,
  type ClinicPatientCohortRow,
  type ConsultantDashboardOverview as Overview,
  type ConsultantProgrammeBrief,
} from "@/lib/programmes/graphql";
import { CONSULTANT_DASHBOARD_QUERY } from "@/lib/consultant/dashboard-graphql";
import { getGraphQLErrorMessage } from "@/lib/auth/session";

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
type DashboardData = {
  consultantDashboardOverview: Overview;
  myCareProgrammes: ConsultantProgrammeBrief[];
  todaysAppointments: AppointmentItem[];
};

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
  if (normalized === "IN_PROGRESS" || normalized === "CHECKED_IN") return "primary" as const;
  if (normalized === "CONFIRMED" || normalized === "COMPLETED") return "success" as const;
  if (normalized === "NO_SHOW" || normalized === "CANCELLED") return "danger" as const;
  return "warning" as const;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-8" aria-label="Loading consultant dashboard">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-36 animate-pulse rounded-2xl bg-white">
          </div>
        ))}
      </div>
      <div className="grid gap-8 xl:grid-cols-2">
        {[0, 1].map((index) => (
          <div key={index} className="h-72 animate-pulse rounded-2xl bg-white">
          </div>
        ))}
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
      variables: { programmeId: selectedProgrammeId, page: 1, limit: 5, orderBy: "attention" },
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
      <EmptyState
        icon={CalendarDays}
        title="Dashboard data is unavailable"
        description={getGraphQLErrorMessage(dashboardQuery.error, "We couldn’t load your dashboard data.")}
        action={<Button size="sm" variant="secondary" onClick={() => void dashboardQuery.refetch()}>Retry</Button>}
      />
    );
  }

  const appointmentColumns: DataTableColumn<AppointmentItem>[] = [
    {
      key: "time",
      header: "Time",
      className: "w-24 font-semibold tabular-nums text-ink",
      render: (row) => formatTime(row.appointment.startsAt),
    },
    {
      key: "patient",
      header: "Patient",
      render: (row) => (
        <Link href={`/consultant/patients/${row.appointment.patientId}`} className="font-semibold text-ink hover:text-primary">
          {row.patientName || "Patient"}
        </Link>
      ),
    },
    {
      key: "type",
      header: "Type",
      className: "text-sm text-muted",
      render: (row) => label(row.appointment.consultationType),
    },
    {
      key: "status",
      header: "Status",
      className: "text-right",
      headerClassName: "text-right",
      render: (row) => <span className="inline-flex"><Badge variant={statusTone(row.appointment.status)}>{label(row.appointment.status)}</Badge></span>,
    },
  ];

  const followUpColumns: DataTableColumn<ClinicPatientCohortRow>[] = [
    {
      key: "patient",
      header: "Patient",
      render: (patient) => (
        <Link href={`/consultant/patients/${patient.patientId}`} className="font-semibold text-ink hover:text-primary">
          {patient.patientDisplayName}
        </Link>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      render: (patient) => <span className="text-sm text-muted">{label(patient.primaryAttentionReason || patient.attentionReasons[0])}</span>,
    },
    {
      key: "alerts",
      header: "Alerts",
      className: "text-right",
      headerClassName: "text-right",
      render: (patient) => patient.activeClinicalAlertCount > 0
        ? <span className="inline-flex"><Badge variant="danger">{patient.activeClinicalAlertCount}</Badge></span>
        : <span className="text-sm text-muted">—</span>,
    },
  ];

  return (
    <div className="min-w-0 space-y-8 [overflow-wrap:anywhere]">
      {dashboardQuery.error && dashboardQuery.data?.myCareProgrammes && dashboardQuery.data?.todaysAppointments ? (
        <div className="flex items-center gap-2 rounded-lg bg-warning/10 px-4 py-3 text-sm text-warning" role="status">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          <span>Dashboard information may be out of date.</span>
          <button type="button" className="font-semibold underline" onClick={() => void dashboardQuery.refetch()}>Retry</button>
        </div>
      ) : null}

      <MetricStrip>
        <MetricCard label="Consultations today" value={overview.todayConsultationsCount} detail={`${overview.upcomingConsultationsCount} upcoming`} icon={CalendarDays} href="/consultant/consultations" />
        <MetricCard label="Active patients" value={overview.activePatientsCount} detail="Across programmes" icon={Users} tone="teal" href="/consultant/patients" />
        <MetricCard label="Care programmes" value={overview.careProgrammesCount} detail="Assigned to you" icon={ClipboardList} tone="violet" href="/consultant/programmes" />
        <MetricCard
          label="Needs attention"
          value={overview.patientsRequiringAttentionCount}
          detail={`${overview.openClinicalAlertsCount} alerts · ${overview.monitoringFollowUpsCount} monitoring · ${overview.baselinesToReviewCount} baselines`}
          icon={CircleAlert}
          tone={overview.patientsRequiringAttentionCount > 0 ? "warning" : "success"}
          href="/consultant/monitoring/alerts"
        />
      </MetricStrip>

      <section className="grid min-w-0 items-start gap-9 xl:grid-cols-2" aria-label="Today’s work">
        <SurfaceSection>
          <SectionHeading
            title="Today’s consultations"
            description={`${overview.todayConsultationsCount} scheduled today`}
            icon={CalendarDays}
            action={<Link href="/consultant/consultations" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-800">Open worklist <ArrowRight className="size-4" /></Link>}
          />
          {dashboardQuery.error && !dashboardQuery.data?.todaysAppointments ? (
            <EmptyState
              className="min-h-52"
              title="Schedule unavailable"
              description={getGraphQLErrorMessage(dashboardQuery.error, "We couldn’t load today’s schedule.")}
              action={<Button type="button" size="sm" variant="secondary" disabled={dashboardQuery.loading} onClick={() => void dashboardQuery.refetch()}>Try again</Button>}
            />
          ) : dashboardQuery.loading && appointments.length === 0 ? (
            <div className="space-y-4 pt-4">
              <div className="h-10 animate-pulse rounded bg-border/40" />
              <div className="h-10 animate-pulse rounded bg-border/40" />
            </div>
          ) : appointments.length === 0 ? (
            <EmptyState className="min-h-32 py-5" icon={CalendarDays} title="Your schedule is clear" description="New consultations will appear here." />
          ) : (
            <DataTable
              label="Today's consultations"
              rows={appointments}
              getRowKey={(row) => row.appointment.id}
              columns={appointmentColumns}
              className="mt-4"
            />
          )}
          {overview.todayConsultationsCount > appointments.length ? (
            <div className="py-3 text-xs text-muted">
              Showing {appointments.length} of {overview.todayConsultationsCount} consultations.
            </div>
          ) : null}
        </SurfaceSection>

        <SurfaceSection>
          <SectionHeading
            title="Patient follow-ups"
            description={`${followUps?.total ?? 0} patients need attention`}
            icon={CircleAlert}
            action={programmes.length > 1 ? (
              <SearchableSelector id="dashboard-programme-filter" label="Care programme" hideLabel className="w-56" value={selectedProgrammeId} options={programmes.map((programme) => ({ value: programme.id, label: programme.name }))} placeholder="Select programme" onChange={setProgrammeId} />
            ) : undefined}
          />
          {dashboardQuery.loading && !dashboardQuery.data?.myCareProgrammes ? (
            <div className="space-y-4 pt-4">
              <div className="h-10 animate-pulse rounded bg-border/40" />
              <div className="h-10 animate-pulse rounded bg-border/40" />
            </div>
          ) : dashboardQuery.error && !dashboardQuery.data?.myCareProgrammes ? (
            <EmptyState
              className="min-h-52"
              title="Programmes unavailable"
              description={getGraphQLErrorMessage(dashboardQuery.error, "We couldn’t load your assigned programmes.")}
              action={<Button type="button" size="sm" variant="secondary" disabled={dashboardQuery.loading} onClick={() => void dashboardQuery.refetch()}>Try again</Button>}
            />
          ) : !programmes.length ? (
            <EmptyState
              className="min-h-36 py-5"
              icon={ClipboardList}
              title="No assigned programmes yet"
              description="Create a programme to start organizing patients into cohorts."
              action={<Button href="/consultant/programmes/setup" size="sm">Create a programme</Button>}
            />
          ) : followUpsQuery.error ? (
            <EmptyState
              className="min-h-52"
              title="Follow-ups unavailable"
              description={getGraphQLErrorMessage(followUpsQuery.error, "We couldn’t load follow-ups for this programme.")}
              action={<Button type="button" size="sm" variant="secondary" disabled={followUpsQuery.loading} onClick={() => void followUpsQuery.refetch()}>Try again</Button>}
            />
          ) : followUpsQuery.loading && !followUps ? (
            <div className="space-y-4 pt-4">
              <div className="h-10 animate-pulse rounded bg-border/40" />
              <div className="h-10 animate-pulse rounded bg-border/40" />
            </div>
          ) : !followUps?.items.length ? (
            <EmptyState className="min-h-32 py-5" icon={CircleAlert} title="You’re up to date" description="No patients need follow-up for this programme." />
          ) : (
            <DataTable
              label="Patients needing follow-up"
              rows={followUps.items}
              getRowKey={(patient) => patient.enrolmentId}
              columns={followUpColumns}
              className="mt-4"
            />
          )}
          {selectedProgrammeId && (followUps?.total ?? 0) > 5 ? (
            <div className="py-3">
              <Link href={`/consultant/programmes/${selectedProgrammeId}`} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:text-primary-800">
                View programme patients <ArrowRight className="size-3.5" />
              </Link>
            </div>
          ) : null}
        </SurfaceSection>
      </section>
    </div>
  );
}
