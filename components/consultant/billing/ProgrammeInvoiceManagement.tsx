"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@apollo/client";
import { Plus, ReceiptText, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DetailModal } from "@/components/ui/detail-modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Panel,
  PanelBody,
  PanelEmpty,
  PanelHeader,
  PanelList,
  PanelTitle,
} from "@/components/ui/panel";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/auth-context";
import { hasProgrammePermission } from "@/lib/programmes/permissions";
import { SearchableSelector } from "@/components/ui/searchable-selector";
import {
  ASSIGN_PROGRAMME_PAYER_MUTATION,
  CANCEL_PROGRAMME_INVOICE_MUTATION,
  CLINIC_CARE_PROGRAMMES_QUERY,
  CLINIC_PROGRAMME_ENROLMENTS_QUERY,
  GENERATE_PROGRAMME_INVOICE_MUTATION,
  ISSUE_PROGRAMME_INVOICE_MUTATION,
  PROGRAMME_INVOICES_QUERY,
  PROGRAMME_PAYERS_QUERY,
  PROGRAMME_PRICES_QUERY,
  RECORD_PROGRAMME_CASH_PAYMENT_MUTATION,
  VOID_PROGRAMME_INVOICE_MUTATION,
  type CareProgramme,
  type ProgrammeEnrolment,
  type ProgrammeInvoicePage,
  type ProgrammePayer,
} from "@/lib/programmes/graphql";

type InvoicesData = {
  programmeInvoices: ProgrammeInvoicePage;
};

type PricesData = {
  managedProgrammePrices: Array<{
    id: string;
    programmeId: string;
    name: string;
    currency: string;
    amount: string;
    billingModel: string;
    billingInterval?: string | null;
    active: boolean;
  }>;
};

type ProgrammesData = {
  clinicCareProgrammes: CareProgramme[];
};

type EnrolmentsData = {
  clinicProgrammeEnrolments: ProgrammeEnrolment[];
};

type PayersData = {
  programmePayers: ProgrammePayer[];
};

const PAGE_SIZE = 25;
const INVOICE_STATUSES = ["DRAFT", "ISSUED", "PARTIALLY_PAID", "PAID", "OVERDUE", "CANCELLED", "VOID"] as const;
type InvoiceStatusFilter = "" | (typeof INVOICE_STATUSES)[number];
const INVOICE_STATUS_FILTERS: readonly InvoiceStatusFilter[] = ["", ...INVOICE_STATUSES];

function money(amount: string, currency: string) {
  const value = Number(amount);
  if (Number.isNaN(value)) return `${currency} ${amount}`;
  try {
    return new Intl.NumberFormat("en-ZM", {
      style: "currency",
      currency,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

function titleCase(value: string | null | undefined) {
  if (!value) return "Unknown";
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function statusVariant(status: string | null | undefined) {
  const normalized = (status ?? "").toUpperCase();
  if (normalized === "PAID" || normalized === "ACTIVE")
    return "success" as const;
  if (normalized === "OVERDUE" || normalized === "COMMERCIALLY_SUSPENDED")
    return "danger" as const;
  if (
    normalized === "ISSUED" ||
    normalized === "PARTIALLY_PAID" ||
    normalized === "IN_GRACE"
  )
    return "warning" as const;
  return "secondary" as const;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-ZM", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ProgrammeInvoiceManagement() {
  const { user } = useAuth();
  const canManageBilling = hasProgrammePermission(user, "billing.manage");
  const [programmeId, setProgrammeId] = useState("");
  const [enrolmentId, setEnrolmentId] = useState("");
  const [payerId, setPayerId] = useState("");
  const [priceId, setPriceId] = useState("");
  const [invoicePage, setInvoicePage] = useState(1);
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatusFilter>("");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceSearchTerm, setInvoiceSearchTerm] = useState("");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [reason, setReason] = useState("");
  const [cashReference, setCashReference] = useState("");
  const [cashNote, setCashNote] = useState("");
  const [adminError, setAdminError] = useState<string | null>(null);
  const [actionModal, setActionModal] = useState<"invoice" | null>(null);
  const [invoiceAction, setInvoiceAction] = useState<"assign" | "generate">(
    "assign",
  );
  const [selectedInvoiceAction, setSelectedInvoiceAction] = useState<{
    invoice: ProgrammeInvoicePage["items"][number];
    action: "cancel" | "void" | "cash";
  } | null>(null);
  useEffect(() => {
    const timeout = window.setTimeout(() => setInvoiceSearchTerm(invoiceSearch.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [invoiceSearch]);
  const programmesQuery = useQuery<ProgrammesData>(
    CLINIC_CARE_PROGRAMMES_QUERY,
    {
      fetchPolicy: "cache-and-network",
    },
  );
  const enrolmentsQuery = useQuery<EnrolmentsData>(
    CLINIC_PROGRAMME_ENROLMENTS_QUERY,
    {
      variables: { programmeId: programmeId || undefined },
      skip: !programmeId,
      fetchPolicy: "cache-and-network",
    },
  );
  const invoicesQuery = useQuery<InvoicesData>(PROGRAMME_INVOICES_QUERY, {
    variables: {
      status: invoiceStatus || undefined,
      search: invoiceSearchTerm || undefined,
      page: invoicePage,
      limit: PAGE_SIZE,
    },
    fetchPolicy: "cache-and-network",
  });
  const pricesQuery = useQuery<PricesData>(PROGRAMME_PRICES_QUERY, {
    variables: { programmeId: programmeId || undefined },
    fetchPolicy: "cache-and-network",
  });
  const payersQuery = useQuery<PayersData>(PROGRAMME_PAYERS_QUERY, {
    variables: { active: true },
    fetchPolicy: "cache-and-network",
  });
  const [assignPayer, assignPayerState] = useMutation(
    ASSIGN_PROGRAMME_PAYER_MUTATION,
  );
  const [generateInvoice, generateInvoiceState] = useMutation(
    GENERATE_PROGRAMME_INVOICE_MUTATION,
  );
  const [issueInvoice, issueInvoiceState] = useMutation(
    ISSUE_PROGRAMME_INVOICE_MUTATION,
  );
  const [cancelInvoice, cancelInvoiceState] = useMutation(
    CANCEL_PROGRAMME_INVOICE_MUTATION,
  );
  const [voidInvoice, voidInvoiceState] = useMutation(
    VOID_PROGRAMME_INVOICE_MUTATION,
  );
  const [recordCashPayment, recordCashPaymentState] = useMutation(
    RECORD_PROGRAMME_CASH_PAYMENT_MUTATION,
  );

  const invoices = invoicesQuery.data?.programmeInvoices.items ?? [];
  const prices = pricesQuery.data?.managedProgrammePrices ?? [];
  const programmes = programmesQuery.data?.clinicCareProgrammes ?? [];
  const enrolments = enrolmentsQuery.data?.clinicProgrammeEnrolments ?? [];
  const payers = payersQuery.data?.programmePayers ?? [];
  const invoicePageData = invoicesQuery.data?.programmeInvoices;
  const programmeOptions = programmes.map((programme) => ({
    value: programme.id,
    label: programme.name,
    description: programme.code,
    badge: titleCase(programme.status),
  }));
  const enrolmentOptions = enrolments.map((enrolment) => ({
    value: enrolment.id,
    label:
      enrolment.patient.fullName ??
      enrolment.patient.email ??
      "Programme enrolment",
    description: `${enrolment.programme.name} · ${enrolment.leadProvider?.displayName ?? "No lead provider"}`,
    badge: titleCase(enrolment.status),
  }));
  const payerOptions = payers
    .filter((payer) => payer.active)
    .map((payer) => ({
      value: payer.id,
      label: payer.displayName,
      description: [
        titleCase(payer.payerType),
        payer.mobileMoneyPhone,
        payer.billingContactEmail,
      ]
        .filter(Boolean)
        .join(" · "),
      badge: payer.active ? "Active" : "Inactive",
    }));
  const priceOptions = prices.map((price) => ({
    value: price.id,
    label: price.name,
    description: `${money(price.amount, price.currency)} · ${titleCase(price.billingModel)} · ${titleCase(price.billingInterval)}`,
    badge: price.active ? "Active" : "Inactive",
  }));
  const saving =
    assignPayerState.loading ||
    generateInvoiceState.loading ||
    issueInvoiceState.loading ||
    cancelInvoiceState.loading ||
    voidInvoiceState.loading ||
    recordCashPaymentState.loading;
  const invalidBillingPeriod = Boolean(periodStart && periodEnd && periodEnd < periodStart);

  function mapError(error: unknown) {
    if (error instanceof Error) return error.message;
    return "Billing request failed.";
  }

  async function refetchBilling() {
    await Promise.all([invoicesQuery.refetch(), pricesQuery.refetch(), payersQuery.refetch(), enrolmentsQuery.refetch()]);
  }

  async function run(action: () => Promise<unknown>) {
    setAdminError(null);
    try {
      await action();
      await refetchBilling();
      return true;
    } catch (err) {
      setAdminError(mapError(err));
      return false;
    }
  }

  async function handleAssignPayer(event: FormEvent) {
    event.preventDefault();
    if (!enrolmentId.trim() || !payerId.trim() || !priceId.trim() || invalidBillingPeriod) return;
    const saved = await run(() =>
      assignPayer({
        variables: {
          enrolmentId: enrolmentId.trim(),
          payerId: payerId.trim(),
          priceId: priceId.trim(),
          data: {
            billingStartDate: periodStart || undefined,
            nextBillingDate: periodEnd || periodStart || undefined,
          },
        },
      }),
    );
    if (saved) setActionModal(null);
  }

  async function handleGenerateInvoice(event: FormEvent) {
    event.preventDefault();
    if (!enrolmentId.trim() || invalidBillingPeriod) return;
    const saved = await run(() =>
      generateInvoice({
        variables: {
          enrolmentId: enrolmentId.trim(),
          periodStart: periodStart || undefined,
          periodEnd: periodEnd || undefined,
          issue: true,
        },
      }),
    );
    if (saved) setActionModal(null);
  }

  return (
    <div className="space-y-6">
      {actionModal === "invoice" ? (
        <DetailModal
          title="Invoice workflow"
          subtitle="Select the enrolment and choose whether to attach billing details or create an invoice."
          onClose={() => setActionModal(null)}
          className="sm:max-w-3xl"
        >
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <Button
                type="button"
                variant={invoiceAction === "assign" ? "primary" : "secondary"}
                onClick={() => setInvoiceAction("assign")}
              >
                Attach payer and price
              </Button>
              <Button
                type="button"
                variant={invoiceAction === "generate" ? "primary" : "secondary"}
                onClick={() => setInvoiceAction("generate")}
              >
                Create invoice
              </Button>
            </div>
            <SearchableSelector
              id="invoice-programme"
              label="Programme *"
              value={programmeId}
              options={programmeOptions}
              placeholder="Search programme"
              emptyLabel={
                programmesQuery.loading
                  ? "Loading programmes…"
                  : "No programmes found"
              }
              onChange={(value) => {
                setProgrammeId(value);
                setEnrolmentId("");
                setPriceId("");
              }}
            />
            <SearchableSelector
              id="invoice-enrolment"
              label="Patient enrolment *"
              value={enrolmentId}
              options={enrolmentOptions}
              placeholder="Select patient enrolment"
              emptyLabel={
                !programmeId
                  ? "Select a programme first"
                  : enrolmentsQuery.loading
                    ? "Loading enrolments…"
                    : "No enrolments found"
              }
              onChange={setEnrolmentId}
            />
            {invoiceAction === "assign" ? (
              <form onSubmit={handleAssignPayer} className="space-y-4">
                <SearchableSelector
                  id="invoice-payer"
                  label="Payer *"
                  value={payerId}
                  options={payerOptions}
                  placeholder="Search payer"
                  emptyLabel={
                    payersQuery.loading
                      ? "Loading payers…"
                      : "No active payers found"
                  }
                  onChange={setPayerId}
                />
                <SearchableSelector
                  id="invoice-price"
                  label="Programme price *"
                  value={priceId}
                  options={priceOptions.filter(
                    (option) => option.badge === "Active",
                  )}
                  placeholder="Select price"
                  emptyLabel={
                    !programmeId
                      ? "Select a programme first"
                      : "No active prices found"
                  }
                  onChange={setPriceId}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm font-medium text-text">
                    Billing starts
                    <input
                      aria-label="Billing start date"
                      type="date"
                      value={periodStart}
                      onChange={(event) => setPeriodStart(event.target.value)}
                      className="mt-1 block h-11 w-full rounded-xl border border-border bg-white px-3 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-text">
                    Next billing date
                    <input
                      aria-label="Next billing date"
                      type="date"
                      value={periodEnd}
                      min={periodStart || undefined}
                      onChange={(event) => setPeriodEnd(event.target.value)}
                      className="mt-1 block h-11 w-full rounded-xl border border-border bg-white px-3 text-sm"
                    />
                  </label>
                </div>
                {adminError ? (
                  <p role="alert" className="text-sm text-danger">
                    {adminError}
                  </p>
                ) : null}
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={
                      !canManageBilling ||
                      saving ||
                      !enrolmentId ||
                      !payerId ||
                      !priceId ||
                      invalidBillingPeriod
                    }
                  >
                    Attach billing
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleGenerateInvoice} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm font-medium text-text">
                    Period starts
                    <input
                      aria-label="Invoice period starts"
                      type="date"
                      value={periodStart}
                      onChange={(event) => setPeriodStart(event.target.value)}
                      className="mt-1 block h-11 w-full rounded-xl border border-border bg-white px-3 text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-text">
                    Period ends
                    <input
                      aria-label="Invoice period ends"
                      type="date"
                      value={periodEnd}
                      min={periodStart || undefined}
                      onChange={(event) => setPeriodEnd(event.target.value)}
                      className="mt-1 block h-11 w-full rounded-xl border border-border bg-white px-3 text-sm"
                    />
                  </label>
                </div>
                {adminError ? (
                  <p role="alert" className="text-sm text-danger">
                    {adminError}
                  </p>
                ) : null}
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={!canManageBilling || saving || !enrolmentId || invalidBillingPeriod}
                  >
                    Create invoice
                  </Button>
                </div>
              </form>
            )}
          </div>
        </DetailModal>
      ) : null}

      {selectedInvoiceAction ? (
        <DetailModal
          title={
            selectedInvoiceAction.action === "cash"
              ? "Record cash payment"
              : `${titleCase(selectedInvoiceAction.action)} invoice`
          }
          subtitle={`Invoice ${selectedInvoiceAction.invoice.invoiceNumber} · balance ${money(selectedInvoiceAction.invoice.balance, selectedInvoiceAction.invoice.currency)}`}
          onClose={() => setSelectedInvoiceAction(null)}
          className="sm:max-w-xl"
        >
          {selectedInvoiceAction.action === "cash" ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void run(() =>
                  recordCashPayment({
                    variables: {
                      invoiceId: selectedInvoiceAction.invoice.id,
                      reference: cashReference || undefined,
                      note: cashNote || undefined,
                    },
                  }),
                ).then((saved) => {
                  if (saved) setSelectedInvoiceAction(null);
                });
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="cash-reference">
                  Cash receipt or reference (optional)
                </Label>
                <Input
                  id="cash-reference"
                  value={cashReference}
                  onChange={(event) => setCashReference(event.target.value)}
                  placeholder="Enter a receipt or transaction reference"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cash-note">Note (optional)</Label>
                <Textarea
                  id="cash-note"
                  value={cashNote}
                  onChange={(event) => setCashNote(event.target.value)}
                />
              </div>
              {adminError ? (
                <p role="alert" className="text-sm text-danger">
                  {adminError}
                </p>
              ) : null}
              <div className="flex justify-end">
                <Button type="submit" disabled={!canManageBilling || saving}>
                  Record payment
                </Button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!reason.trim()) return;
                const mutation =
                  selectedInvoiceAction.action === "cancel"
                    ? cancelInvoice({
                        variables: {
                          invoiceId: selectedInvoiceAction.invoice.id,
                          reason,
                        },
                      })
                    : voidInvoice({
                        variables: {
                          invoiceId: selectedInvoiceAction.invoice.id,
                          reason,
                        },
                      });
                void run(() => mutation).then((saved) => {
                  if (saved) {
                    setSelectedInvoiceAction(null);
                    setReason("");
                  }
                });
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="invoice-action-reason">Reason *</Label>
                <Textarea
                  id="invoice-action-reason"
                  required
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Explain why this invoice is being changed."
                />
              </div>
              {adminError ? (
                <p role="alert" className="text-sm text-danger">
                  {adminError}
                </p>
              ) : null}
              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="danger"
                  disabled={!canManageBilling || saving || !reason.trim()}
                >
                  {titleCase(selectedInvoiceAction.action)} invoice
                </Button>
              </div>
            </form>
          )}
        </DetailModal>
      ) : null}

        <Panel>
          <PanelHeader>
            <PanelTitle icon={ReceiptText} count={invoicePageData?.total ?? invoices.length}>
              Programme Invoices
            </PanelTitle>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void invoicesQuery.refetch()}
            >
              Refresh
            </Button>
            <Button type="button" size="sm" onClick={() => { setAdminError(null); setInvoiceAction("assign"); setProgrammeId(""); setEnrolmentId(""); setPayerId(""); setPriceId(""); setPeriodStart(""); setPeriodEnd(""); setActionModal("invoice"); }}><Plus className="size-4" />Set up billing</Button>
          </PanelHeader>
          <div className="space-y-3 border-b border-border px-5 py-4">
            <Input aria-label="Search programme invoices" placeholder="Search invoice, payer, programme, or patient" value={invoiceSearch} onChange={(event) => { setInvoiceSearch(event.target.value); setInvoicePage(1); }} />
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter invoice status">
              {INVOICE_STATUS_FILTERS.map((filter) => <Button key={filter || "ALL"} type="button" size="sm" variant={invoiceStatus === filter ? "primary" : "ghost"} aria-pressed={invoiceStatus === filter} onClick={() => { setInvoiceStatus(filter); setInvoicePage(1); }}>{titleCase(filter || "All")}</Button>)}
            </div>
          </div>
          {invoicesQuery.error && invoicePageData ? <p role="status" className="px-5 py-3 text-sm text-warning">Showing saved invoices. The latest refresh failed.</p> : null}
          {invoicesQuery.loading && invoices.length === 0 ? (
            <PanelBody>
              <div className="h-32 animate-pulse rounded-lg bg-border/40" />
            </PanelBody>
          ) : invoicesQuery.error && !invoicePageData ? (
            <PanelEmpty className="text-warning">Unable to load programme invoices. <Button type="button" size="sm" variant="secondary" onClick={() => void invoicesQuery.refetch()}>Retry</Button></PanelEmpty>
          ) : invoices.length === 0 ? (
            <PanelEmpty>
              {invoiceSearchTerm ? "No invoices match this search." : "No programme invoices have been generated yet."}
            </PanelEmpty>
          ) : (
            <PanelList>
              {invoices.map((invoice) => (
                <div key={invoice.id} className="px-5 py-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <Link href={`/consultant/billing/invoices/${invoice.id}`} className="break-all text-sm font-semibold text-primary hover:underline">{invoice.invoiceNumber}</Link>
                      <p className="mt-1 text-xs text-muted">
                        {formatDate(invoice.billingPeriodStart)} to{" "}
                        {formatDate(invoice.billingPeriodEnd)}
                      </p>
                      <p className="mt-1 break-words text-xs text-muted">
                        {invoice.payer.displayName}
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-sm font-semibold text-text">
                        {money(invoice.balance, invoice.currency)}
                      </p>
                      <Badge
                        className="mt-2"
                        variant={statusVariant(invoice.status)}
                      >
                        {titleCase(invoice.status)}
                      </Badge>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={
                        !canManageBilling ||
                        saving ||
                        invoice.status !== "DRAFT"
                      }
                      onClick={() =>
                        void run(() =>
                          issueInvoice({
                            variables: { invoiceId: invoice.id },
                          }),
                        )
                      }
                    >
                      Issue
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={
                        !canManageBilling ||
                        saving ||
                        !["DRAFT", "ISSUED"].includes(invoice.status)
                      }
                      onClick={() => {
                        setReason("");
                        setAdminError(null);
                        setSelectedInvoiceAction({ invoice, action: "cancel" });
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={
                        !canManageBilling || saving || invoice.status === "VOID"
                      }
                      onClick={() => {
                        setReason("");
                        setAdminError(null);
                        setSelectedInvoiceAction({ invoice, action: "void" });
                      }}
                    >
                      Void
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        !canManageBilling ||
                        saving ||
                        Number(invoice.balance) <= 0 ||
                        !["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(
                          invoice.status,
                        )
                      }
                      onClick={() => {
                        setCashReference("");
                        setCashNote("");
                        setAdminError(null);
                        setSelectedInvoiceAction({ invoice, action: "cash" });
                      }}
                    >
                      Record cash
                    </Button>
                  </div>
                </div>
              ))}
            </PanelList>
          )}
          {invoicePageData && invoicePageData.total > PAGE_SIZE ? <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3"><span className="text-xs text-muted">{(invoicePage - 1) * PAGE_SIZE + 1}–{Math.min(invoicePage * PAGE_SIZE, invoicePageData.total)} of {invoicePageData.total}</span><div className="flex gap-2"><Button type="button" size="sm" variant="ghost" disabled={invoicePage <= 1 || invoicesQuery.loading} onClick={() => setInvoicePage((current) => current - 1)}><ChevronLeft className="size-4" />Previous</Button><Button type="button" size="sm" variant="ghost" disabled={invoicePage >= Math.ceil(invoicePageData.total / PAGE_SIZE) || invoicesQuery.loading} onClick={() => setInvoicePage((current) => current + 1)}>Next<ChevronRight className="size-4" /></Button></div></div> : null}
        </Panel>
    </div>
  );
}
