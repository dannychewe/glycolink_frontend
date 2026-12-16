"use client";

import { useQuery } from "@apollo/client";
import { AlertTriangle, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel, PanelBody, StatTile } from "@/components/ui/panel";
import { CLINIC_PROGRAMME_BILLING_SUMMARY_QUERY, type ClinicProgrammeBillingSummary } from "@/lib/programmes/graphql";

type SummaryData = { clinicProgrammeBillingSummary: ClinicProgrammeBillingSummary };

function money(amount: string, currency: string) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "—";
  try { return new Intl.NumberFormat("en-ZM", { style: "currency", currency }).format(value); }
  catch { return `${currency} ${value.toFixed(2)}`; }
}

export function ProgrammeBillingOverview() {
  const { data, loading, error, refetch } = useQuery<SummaryData>(CLINIC_PROGRAMME_BILLING_SUMMARY_QUERY, { fetchPolicy: "cache-and-network" });
  const summary = data?.clinicProgrammeBillingSummary;
  if (loading && !summary) return <div className="h-64 animate-pulse rounded-lg bg-border/40" />;
  if (error && !summary) return <Panel><PanelBody className="flex flex-wrap items-center justify-between gap-3 text-warning"><div className="flex items-center gap-3"><AlertTriangle className="size-5" /><p className="text-sm">Unable to load programme billing summary.</p></div><Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch()}>Try again</Button></PanelBody></Panel>;
  if (!summary) return null;
  return <div className="space-y-4">
    {error ? <p role="status" className="text-sm text-warning">Showing saved totals. Refresh failed.</p> : null}
    {summary.amountsByCurrency.map((amount) => <div key={amount.currency} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <StatTile label={`Collected · ${amount.currency}`} value={money(amount.amountCollected, amount.currency)} sublabel="Paid invoice amounts" icon={ReceiptText} tone="success" />
      <StatTile label={`Outstanding · ${amount.currency}`} value={money(amount.outstandingBalance, amount.currency)} sublabel="Open invoice balances" icon={ReceiptText} tone={Number(amount.outstandingBalance) > 0 ? "warning" : "neutral"} />
      <StatTile label={`Invoiced · ${amount.currency}`} value={money(amount.amountInvoiced, amount.currency)} sublabel="Across programme invoices" icon={ReceiptText} tone="neutral" />
    </div>)}
    {summary.amountsByCurrency.length === 0 ? <p className="text-sm text-muted">No programme invoices have been issued yet.</p> : null}
    <div className="grid gap-4 md:grid-cols-2">
      <StatTile label="Billing setup needed" value={summary.pendingBillingSetup} sublabel={`${summary.activeBillableEnrolments} active billable enrolments`} icon={ReceiptText} tone={summary.pendingBillingSetup > 0 ? "warning" : "success"} />
      <StatTile label="Active entitlements" value={summary.entitlementsActive} sublabel={`${summary.entitlementsInGrace} in grace · ${summary.entitlementsCommerciallySuspended} suspended`} icon={ReceiptText} tone={summary.entitlementsCommerciallySuspended > 0 ? "warning" : "success"} />
    </div>
  </div>;
}
