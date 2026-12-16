"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@apollo/client";
import { ChevronLeft, ChevronRight, CreditCard } from "lucide-react";
import { StatusBadge, toneForLifecycleStatus } from "@/components/design-system";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Container } from "@/components/ui/container";
import { Panel, PanelBody } from "@/components/ui/panel";
import { SurfaceSection } from "@/components/ui/surface-section";
import { getGraphQLErrorMessage } from "@/features/auth/auth-context";
import { titleCase } from "@/lib/utils/format";
import {
  PROVIDER_APPOINTMENT_PAYMENT_DETAIL_QUERY,
  PROVIDER_APPOINTMENT_PAYMENT_SUMMARY_QUERY,
  PROVIDER_APPOINTMENT_PAYMENTS_PAGE_QUERY,
} from "@/lib/payments/graphql";

const PAGE_SIZE = 25;
const STATUS_FILTERS = [
  { label: "All", value: "" },
  { label: "Pending", value: "PENDING" },
  { label: "Initiated", value: "INITIATED" },
  { label: "Confirmed", value: "CONFIRMED" },
  { label: "Failed", value: "FAILED" },
  { label: "Expired", value: "EXPIRED" },
  { label: "Cancelled", value: "CANCELLED" },
] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number]["value"];
type Payment = {
  id: string;
  amount: string;
  currency: string;
  method: string;
  status: string;
  confirmedAt: string | null;
  expiresAt: string | null;
  commissionAmount: string | null;
  gatewayFeeAmount: string | null;
  netPayoutAmount: string | null;
  appointment: {
    id: string;
    startsAt: string;
    consultationType: string | null;
    patientName: string | null;
  } | null;
};
type PageData = {
  providerAppointmentPaymentsPage: {
    items: Payment[];
    total: number;
    page: number;
    limit: number;
  };
};
type PageVariables = {
  search?: string;
  status?: string;
  page: number;
  limit: number;
};
type CurrencySummary = {
  currency: string;
  confirmedTotal: string;
  pendingTotal: string;
  netTotal: string;
  confirmedCount: number;
  pendingCount: number;
};
type SummaryData = {
  providerAppointmentPaymentSummary: { amountsByCurrency: CurrencySummary[] };
};

function money(amount: string | number | null | undefined, currency: string) {
  if (amount === null || amount === undefined) return "—";
  const value = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(value)) return "—";
  try {
    return new Intl.NumberFormat("en-ZM", { style: "currency", currency }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-ZM", {
    timeZone: "Africa/Lusaka",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function PaymentSummary() {
  const { data, loading, error, refetch } = useQuery<SummaryData>(
    PROVIDER_APPOINTMENT_PAYMENT_SUMMARY_QUERY,
    { fetchPolicy: "cache-and-network" },
  );
  const amounts = data?.providerAppointmentPaymentSummary.amountsByCurrency ?? [];

  return (
    <section aria-label="Consultation payment totals" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-text">Payment totals</h2>
        {error ? <Button type="button" variant="ghost" size="sm" onClick={() => void refetch()}>Retry totals</Button> : null}
      </div>
      {loading && !data ? <div className="h-24 animate-pulse rounded-lg bg-border/40" /> : null}
      {error && !data ? <p role="alert" className="text-sm text-danger">{getGraphQLErrorMessage(error, "Unable to load payment totals.")}</p> : null}
      {data && amounts.length === 0 ? <p className="text-sm text-muted">No consultation payment totals yet.</p> : null}
      {amounts.map((summary) => (
        <div key={summary.currency} className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-white px-4 py-4">
            <p className="text-xs text-muted">Received · {summary.currency}</p>
            <p className="mt-1 text-base font-semibold text-text">{money(summary.confirmedTotal, summary.currency)}</p>
            <p className="mt-0.5 text-xs text-muted">{summary.confirmedCount} confirmed</p>
          </div>
          <div className="rounded-2xl bg-white px-4 py-4">
            <p className="text-xs text-muted">Pending · {summary.currency}</p>
            <p className="mt-1 text-base font-semibold text-text">{money(summary.pendingTotal, summary.currency)}</p>
            <p className="mt-0.5 text-xs text-muted">{summary.pendingCount} awaiting confirmation</p>
          </div>
          <div className="rounded-2xl bg-white px-4 py-4">
            <p className="text-xs text-muted">Net earnings · {summary.currency}</p>
            <p className="mt-1 text-base font-semibold text-text">{money(summary.netTotal, summary.currency)}</p>
            <p className="mt-0.5 text-xs text-muted">After payment fees</p>
          </div>
        </div>
      ))}
      {error && data ? <p role="status" className="text-xs text-warning">Showing saved totals. Refresh failed.</p> : null}
    </section>
  );
}

export function ProviderAppointmentPayments() {
  const [status, setStatus] = useState<StatusFilter>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const variables: PageVariables = {
    search: debouncedSearch || undefined,
    status: status || undefined,
    page,
    limit: PAGE_SIZE,
  };
  const { data, loading, error, refetch } = useQuery<PageData, PageVariables>(
    PROVIDER_APPOINTMENT_PAYMENTS_PAGE_QUERY,
    { variables, fetchPolicy: "cache-and-network", notifyOnNetworkStatusChange: true },
  );
  const result = data?.providerAppointmentPaymentsPage;
  const payments = result?.items ?? [];
  const total = result?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function changeStatus(value: StatusFilter) {
    setStatus(value);
    setPage(1);
  }

  return (
    <div className="space-y-7">
      <PaymentSummary />
      <SurfaceSection aria-label="Consultation payment history" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-text">Payment history</h2>
            {result ? <p className="mt-1 text-xs text-muted">{total} {total === 1 ? "payment" : "payments"}</p> : null}
          </div>
          <Button type="button" variant="secondary" size="sm" disabled={loading} onClick={() => void refetch(variables)}>Refresh</Button>
        </div>
        <Input
          aria-label="Search payments by patient name or email"
          placeholder="Search patients by name or email"
          value={search}
          onChange={(event) => { setSearch(event.target.value); setPage(1); }}
        />
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 w-fit" role="group" aria-label="Filter payments by status">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value || "all"}
              type="button"
              aria-pressed={status === filter.value}
              onClick={() => changeStatus(filter.value)}
              className={`rounded-lg px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${status === filter.value ? "bg-white font-semibold text-primary" : "text-slate-600 hover:bg-white/70 hover:text-slate-900"}`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        {error && !result ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-danger/20 py-4">
            <p role="alert" className="text-sm text-danger">{getGraphQLErrorMessage(error, "Unable to load consultation payments.")}</p>
            <Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch(variables)}>Try again</Button>
          </div>
        ) : null}
        {error && result ? (
          <p role="status" className="border-y border-warning/30 py-3 text-sm text-warning">Showing saved payments. The latest refresh failed.</p>
        ) : null}
        {loading && !result ? <div className="h-40 animate-pulse rounded-lg bg-border/40" /> : null}
        {!loading && !error && payments.length === 0 ? (
          <div className="border-y border-border py-10 text-center">
            <CreditCard className="mx-auto size-7 text-muted/60" />
            <p className="mt-3 text-sm font-medium text-text">{debouncedSearch ? "No payments match this search" : "No payments found"}</p>
            <p className="mt-1 text-sm text-muted">{debouncedSearch ? "Try another patient name or email." : "Consultation payments will appear here."}</p>
          </div>
        ) : null}
        {payments.length > 0 ? (
          <ul className="divide-y divide-border/70 rounded-2xl bg-white px-4" aria-label="Consultation payments">
            {payments.map((payment) => (
              <li key={payment.id}>
                <Link href={`/consultant/payments/${payment.id}`} className="flex flex-col gap-3 py-4 transition-colors hover:bg-primary/[0.025] sm:flex-row sm:items-center sm:justify-between sm:px-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text">{payment.appointment?.patientName || "Patient"}</p>
                    <p className="mt-1 text-sm text-muted">{formatDateTime(payment.appointment?.startsAt)}{payment.appointment?.consultationType ? ` · ${titleCase(payment.appointment.consultationType)}` : ""}</p>
                    <p className="mt-0.5 text-xs text-muted">{titleCase(payment.method)}</p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <p className="text-sm font-semibold text-text">{money(payment.amount, payment.currency)}</p>
                    <StatusBadge tone={toneForLifecycleStatus(payment.status)} label={titleCase(payment.status)} size="sm" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {result && totalPages > 1 ? (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <p className="text-xs text-muted">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}</p>
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" variant="ghost" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}><ChevronLeft className="size-4" />Previous</Button>
              <span className="text-xs tabular-nums text-muted">Page {page} of {totalPages}</span>
              <Button type="button" size="sm" variant="ghost" disabled={page >= totalPages || loading} onClick={() => setPage((current) => current + 1)}>Next<ChevronRight className="size-4" /></Button>
            </div>
          </footer>
        ) : null}
      </SurfaceSection>
    </div>
  );
}

type PaymentDetail = {
  id: string;
  amount: string;
  currency: string;
  purpose: string;
  method: string;
  status: string;
  failureReason: string | null;
  expiresAt: string | null;
  confirmedAt: string | null;
  commissionRatePercent: string | null;
  commissionAmount: string | null;
  gatewayFeeRatePercent: string | null;
  gatewayFeeAmount: string | null;
  netPayoutAmount: string | null;
  appointment: {
    id: string;
    patientId: string;
    patientName: string | null;
    startsAt: string;
    endsAt: string | null;
    consultationType: string | null;
    status: string;
  } | null;
};
type PaymentDetailData = { providerAppointmentPayment: PaymentDetail | null };

export function ConsultantPaymentDetail({ paymentId }: { paymentId: string }) {
  const { data, loading, error, refetch } = useQuery<PaymentDetailData, { paymentId: string }>(
    PROVIDER_APPOINTMENT_PAYMENT_DETAIL_QUERY,
    { variables: { paymentId }, fetchPolicy: "cache-and-network" },
  );
  const payment = data?.providerAppointmentPayment;
  if (loading && !payment) return <Container className="py-6"><div className="h-64 animate-pulse rounded-lg bg-border/40" /></Container>;
  if (error || !payment) {
    return (
      <Container className="space-y-5 py-2">
        <PageHeader title="Payment" breadcrumbs={[{ label: "Consultation payments", href: "/consultant/payments" }, { label: "Details" }]} />
        <Panel><PanelBody className="flex flex-wrap items-center justify-between gap-3">
          <p role="alert" className="text-sm text-danger">{getGraphQLErrorMessage(error, "This payment could not be loaded.")}</p>
          <Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch()}>Try again</Button>
        </PanelBody></Panel>
      </Container>
    );
  }

  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        title={payment.appointment?.patientName || "Consultation payment"}
        description={`${titleCase(payment.method)} · ${formatDateTime(payment.appointment?.startsAt)}`}
        breadcrumbs={[{ label: "Consultation payments", href: "/consultant/payments" }, { label: "Details" }]}
        actions={payment.appointment ? <Button href={`/consultant/appointments/${payment.appointment.id}`} size="sm" variant="secondary">Appointment details</Button> : undefined}
      />
      {error ? <p role="status" className="text-sm text-warning">Showing saved details. Refresh failed.</p> : null}
      <Panel><PanelBody className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div><p className="text-xs text-muted">Amount charged</p><p className="mt-1 text-xl font-semibold text-text">{money(payment.amount, payment.currency)}</p></div>
          <StatusBadge tone={toneForLifecycleStatus(payment.status)} label={titleCase(payment.status)} />
        </div>
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <div><dt className="text-xs text-muted">Patient</dt><dd className="mt-1 text-sm font-medium text-text">{payment.appointment?.patientName || "Patient"}</dd></div>
          {payment.appointment ? <div><dt className="text-xs text-muted">Consultation</dt><dd className="mt-1 text-sm font-medium text-text">{titleCase(payment.appointment.consultationType || "Consultation")}</dd></div> : null}
          {payment.appointment ? <div><dt className="text-xs text-muted">Appointment status</dt><dd className="mt-1 text-sm font-medium text-text">{titleCase(payment.appointment.status)}</dd></div> : null}
          <div><dt className="text-xs text-muted">Payment method</dt><dd className="mt-1 text-sm font-medium text-text">{titleCase(payment.method)}</dd></div>
          <div><dt className="text-xs text-muted">Confirmed</dt><dd className="mt-1 text-sm font-medium text-text">{formatDateTime(payment.confirmedAt)}</dd></div>
          <div><dt className="text-xs text-muted">Expires</dt><dd className="mt-1 text-sm font-medium text-text">{formatDateTime(payment.expiresAt)}</dd></div>
          {payment.failureReason ? <div className="sm:col-span-2"><dt className="text-xs text-muted">Failure reason</dt><dd className="mt-1 text-sm text-text">{payment.failureReason}</dd></div> : null}
        </dl>
        {payment.status === "CONFIRMED" ? <div className="border-t border-border pt-4">
          <h2 className="text-sm font-semibold text-text">Payment breakdown</h2>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div><dt className="text-xs text-muted">Gross</dt><dd className="mt-1 text-sm font-medium text-text">{money(payment.amount, payment.currency)}</dd></div>
            <div><dt className="text-xs text-muted">Platform commission{payment.commissionRatePercent ? ` (${payment.commissionRatePercent}%)` : ""}</dt><dd className="mt-1 text-sm font-medium text-text">{money(payment.commissionAmount, payment.currency)}</dd></div>
            <div><dt className="text-xs text-muted">Gateway fee{payment.gatewayFeeRatePercent ? ` (${payment.gatewayFeeRatePercent}%)` : ""}</dt><dd className="mt-1 text-sm font-medium text-text">{money(payment.gatewayFeeAmount, payment.currency)}</dd></div>
            <div><dt className="text-xs text-muted">Net earnings</dt><dd className="mt-1 text-sm font-semibold text-text">{money(payment.netPayoutAmount, payment.currency)}</dd></div>
          </dl>
        </div> : null}
      </PanelBody></Panel>
    </Container>
  );
}
