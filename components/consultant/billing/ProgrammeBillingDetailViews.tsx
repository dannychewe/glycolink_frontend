"use client";

import Link from "next/link";
import { useQuery } from "@apollo/client";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Panel, PanelBody } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { getGraphQLErrorMessage } from "@/features/auth/auth-context";
import { PROGRAMME_INVOICE_QUERY, PROGRAMME_PAYER_QUERY, PROGRAMME_PAYMENT_INTENT_QUERY, type ProgrammeInvoice, type ProgrammePayer, type ProgrammePaymentIntent } from "@/lib/programmes/graphql";

type InvoiceData = { programmeInvoice: ProgrammeInvoice | null };
type PayerData = { programmePayer: ProgrammePayer | null };
type PaymentData = { programmePaymentIntent: ProgrammePaymentIntent & { programmeInvoiceNumber?: string | null; programmePayerName?: string | null; programmePatientName?: string | null } | null };

function currency(amount: string | null | undefined, code: string) {
  const parsed = Number(amount);
  if (!Number.isFinite(parsed)) return "—";
  try { return new Intl.NumberFormat("en-ZM", { style: "currency", currency: code }).format(parsed); }
  catch { return `${code} ${parsed.toFixed(2)}`; }
}
function date(value: string | null | undefined) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString("en-ZM", { timeZone: "Africa/Lusaka", year: "numeric", month: "short", day: "numeric" });
}
function pretty(value: string | null | undefined) { return value ? value.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "—"; }
function tone(status: string) { const value = status.toUpperCase(); return value === "PAID" || value === "CONFIRMED" || value === "ACTIVE" ? "success" as const : value === "OVERDUE" || value === "FAILED" || value === "CANCELLED" || value === "VOID" ? "danger" as const : "warning" as const; }

function LoadFailure({ title, message, retry, loading }: { title: string; message: string; retry: () => void; loading: boolean }) {
  return <Container className="space-y-5 py-2"><PageHeader title={title} breadcrumbs={[{ label: "Programme billing", href: "/consultant/billing" }, { label: title }]} /><Panel><PanelBody className="flex flex-wrap items-center justify-between gap-3"><p role="alert" className="text-sm text-danger">{message}</p><Button type="button" size="sm" variant="secondary" disabled={loading} onClick={retry}>Try again</Button></PanelBody></Panel></Container>;
}

export function ProgrammeInvoiceDetailView({ invoiceId }: { invoiceId: string }) {
  const { data, loading, error, refetch } = useQuery<InvoiceData, { invoiceId: string }>(PROGRAMME_INVOICE_QUERY, { variables: { invoiceId }, fetchPolicy: "cache-and-network" });
  const invoice = data?.programmeInvoice;
  if (loading && !invoice) return <Container className="py-6"><div className="h-64 animate-pulse rounded-lg bg-border/40" /></Container>;
  if (error || !invoice) return <LoadFailure title="Invoice" message={getGraphQLErrorMessage(error, "This invoice could not be loaded.")} retry={() => void refetch()} loading={loading} />;
  return <Container className="space-y-6 py-2">
    <PageHeader title={invoice.invoiceNumber} description={`${invoice.programmeName} · ${invoice.patientName || "Patient"}`} breadcrumbs={[{ label: "Programme billing", href: "/consultant/billing" }, { label: "Invoices", href: "/consultant/billing/invoices" }, { label: "Details" }]} actions={<Link className="text-sm font-medium text-primary hover:underline" href={`/consultant/billing/payers/${invoice.payer.id}`}>Payer details</Link>} />
    {error ? <p role="status" className="text-sm text-warning">Showing saved invoice details. Refresh failed.</p> : null}
    <Panel><PanelBody className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4"><div><p className="text-xs text-muted">Balance due</p><p className="mt-1 text-xl font-semibold text-text">{currency(invoice.balance, invoice.currency)}</p></div><Badge variant={tone(invoice.status)}>{pretty(invoice.status)}</Badge></div>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div><dt className="text-xs text-muted">Patient</dt><dd className="mt-1 text-sm font-medium text-text">{invoice.patientName || "Patient"}</dd></div>
        <div><dt className="text-xs text-muted">Payer</dt><dd className="mt-1 text-sm font-medium text-text">{invoice.payer.displayName}</dd></div>
        <div><dt className="text-xs text-muted">Issue date</dt><dd className="mt-1 text-sm font-medium text-text">{date(invoice.issueDate)}</dd></div>
        <div><dt className="text-xs text-muted">Due date</dt><dd className="mt-1 text-sm font-medium text-text">{date(invoice.dueDate)}</dd></div>
        <div><dt className="text-xs text-muted">Billing period</dt><dd className="mt-1 text-sm font-medium text-text">{date(invoice.billingPeriodStart)} – {date(invoice.billingPeriodEnd)}</dd></div>
        <div><dt className="text-xs text-muted">Amount paid</dt><dd className="mt-1 text-sm font-medium text-text">{currency(invoice.amountPaid, invoice.currency)}</dd></div>
        {invoice.cancelledAt ? <div><dt className="text-xs text-muted">Cancelled</dt><dd className="mt-1 text-sm font-medium text-text">{date(invoice.cancelledAt)}</dd></div> : null}
        {invoice.cancellationReason ? <div><dt className="text-xs text-muted">Cancellation reason</dt><dd className="mt-1 text-sm text-text">{invoice.cancellationReason}</dd></div> : null}
      </dl>
      <div className="border-t border-border pt-4"><h2 className="text-sm font-semibold text-text">Line items</h2><ul className="mt-3 divide-y divide-border">{invoice.lineItems.map((item) => <li key={item.id} className="flex flex-wrap justify-between gap-3 py-3"><div><p className="text-sm font-medium text-text">{item.description}</p><p className="mt-1 text-xs text-muted">{item.quantity} × {currency(item.unitAmount, invoice.currency)}</p></div><p className="text-sm font-medium text-text">{currency(item.lineTotal, invoice.currency)}</p></li>)}</ul><div className="mt-3 flex justify-end border-t border-border pt-3"><p className="text-sm font-semibold text-text">Total {currency(invoice.total, invoice.currency)}</p></div></div>
    </PanelBody></Panel>
  </Container>;
}

export function ProgrammePayerDetailView({ payerId }: { payerId: string }) {
  const { data, loading, error, refetch } = useQuery<PayerData, { payerId: string }>(PROGRAMME_PAYER_QUERY, { variables: { payerId }, fetchPolicy: "cache-and-network" });
  const payer = data?.programmePayer;
  if (loading && !payer) return <Container className="py-6"><div className="h-64 animate-pulse rounded-lg bg-border/40" /></Container>;
  if (error || !payer) return <LoadFailure title="Payer" message={getGraphQLErrorMessage(error, "This payer could not be loaded.")} retry={() => void refetch()} loading={loading} />;
  return <Container className="space-y-6 py-2">
    <PageHeader title={payer.displayName} description={`${pretty(payer.payerType)} payer`} breadcrumbs={[{ label: "Programme billing", href: "/consultant/billing" }, { label: "Payers", href: "/consultant/billing/payers" }, { label: "Details" }]} />
    {error ? <p role="status" className="text-sm text-warning">Showing saved payer details. Refresh failed.</p> : null}
    <Panel><PanelBody><dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div><dt className="text-xs text-muted">Status</dt><dd className="mt-1"><Badge variant={payer.active ? "success" : "secondary"}>{payer.active ? "Active" : "Inactive"}</Badge></dd></div>
      <div><dt className="text-xs text-muted">Payer type</dt><dd className="mt-1 text-sm font-medium text-text">{pretty(payer.payerType)}</dd></div>
      <div><dt className="text-xs text-muted">Currency</dt><dd className="mt-1 text-sm font-medium text-text">{payer.currency}</dd></div>
      <div><dt className="text-xs text-muted">Mobile money</dt><dd className="mt-1 text-sm font-medium text-text">{payer.mobileMoneyPhone || "Not provided"}</dd></div>
      <div><dt className="text-xs text-muted">Billing contact</dt><dd className="mt-1 text-sm font-medium text-text">{payer.billingContactName || "Not provided"}</dd></div>
      <div><dt className="text-xs text-muted">Email</dt><dd className="mt-1 break-all text-sm font-medium text-text">{payer.billingContactEmail || "Not provided"}</dd></div>
    </dl></PanelBody></Panel>
  </Container>;
}

export function ProgrammePaymentDetailView({ paymentId }: { paymentId: string }) {
  const { data, loading, error, refetch } = useQuery<PaymentData, { paymentId: string }>(PROGRAMME_PAYMENT_INTENT_QUERY, { variables: { paymentId }, fetchPolicy: "cache-and-network" });
  const payment = data?.programmePaymentIntent;
  if (loading && !payment) return <Container className="py-6"><div className="h-64 animate-pulse rounded-lg bg-border/40" /></Container>;
  if (error || !payment) return <LoadFailure title="Programme payment" message={getGraphQLErrorMessage(error, "This payment could not be loaded.")} retry={() => void refetch()} loading={loading} />;
  return <Container className="space-y-6 py-2">
    <PageHeader title={payment.programmeInvoiceNumber || "Programme payment"} description={[payment.programmePayerName, payment.programmePatientName].filter(Boolean).join(" · ")} breadcrumbs={[{ label: "Programme billing", href: "/consultant/billing" }, { label: "Payments", href: "/consultant/billing/payments" }, { label: "Details" }]} actions={payment.programmeInvoiceId ? <Button href={`/consultant/billing/invoices/${payment.programmeInvoiceId}`} variant="secondary" size="sm">Invoice details</Button> : undefined} />
    {error ? <p role="status" className="text-sm text-warning">Showing saved payment details. Refresh failed.</p> : null}
    <Panel><PanelBody className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4"><div><p className="text-xs text-muted">Amount</p><p className="mt-1 text-xl font-semibold text-text">{currency(payment.amount, payment.currency)}</p></div><Badge variant={tone(payment.status)}>{pretty(payment.status)}</Badge></div>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div><dt className="text-xs text-muted">Method</dt><dd className="mt-1 text-sm font-medium text-text">{pretty(payment.method)}</dd></div>
        <div><dt className="text-xs text-muted">Purpose</dt><dd className="mt-1 text-sm font-medium text-text">{pretty(payment.purpose)}</dd></div>
        <div><dt className="text-xs text-muted">Confirmed</dt><dd className="mt-1 text-sm font-medium text-text">{date(payment.confirmedAt)}</dd></div>
        <div><dt className="text-xs text-muted">Expires</dt><dd className="mt-1 text-sm font-medium text-text">{date(payment.expiresAt)}</dd></div>
        {payment.failureReason ? <div className="sm:col-span-2"><dt className="text-xs text-muted">Failure reason</dt><dd className="mt-1 text-sm text-danger">{payment.failureReason}</dd></div> : null}
      </dl>
      <div className="border-t border-border pt-4"><Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch()}>Refresh status</Button></div>
    </PanelBody></Panel>
  </Container>;
}
