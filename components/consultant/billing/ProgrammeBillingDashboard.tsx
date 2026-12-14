"use client";

import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { AlertTriangle, CreditCard, Plus, ReceiptText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DetailModal } from "@/components/ui/detail-modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Panel,
  PanelBody,
  PanelEmpty,
  PanelHeader,
  PanelList,
  PanelTitle,
  StatTile,
} from "@/components/ui/panel";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/auth-context";
import { CONSULTANT_CLIENTS_QUERY } from "@/lib/consultant/clients-graphql";
import { PROGRAMME_PAYER_TYPE_OPTIONS } from "@/lib/payments/choices";
import { hasProgrammePermission } from "@/lib/programmes/permissions";
import { SearchableSelector } from "@/components/ui/searchable-selector";
import { ProgrammePricingPanel } from "@/components/consultant/programmes/ProgrammePricingPanel";
import {
  ASSIGN_PROGRAMME_PAYER_MUTATION,
  CANCEL_PROGRAMME_INVOICE_MUTATION,
  CLINIC_CARE_PROGRAMMES_QUERY,
  CLINIC_PROGRAMME_BILLING_SUMMARY_QUERY,
  CLINIC_PROGRAMME_ENROLMENTS_QUERY,
  CREATE_PROGRAMME_PAYER_MUTATION,
  GENERATE_PROGRAMME_INVOICE_MUTATION,
  ISSUE_PROGRAMME_INVOICE_MUTATION,
  PROGRAMME_PAYMENT_INTENT_QUERY,
  PROGRAMME_PAYMENT_INTENTS_QUERY,
  PROGRAMME_INVOICES_QUERY,
  PROGRAMME_PAYERS_QUERY,
  PROGRAMME_PRICES_QUERY,
  RECORD_PROGRAMME_CASH_PAYMENT_MUTATION,
  VOID_PROGRAMME_INVOICE_MUTATION,
  type CareProgramme,
  type ClinicProgrammeBillingSummary,
  type ProgrammeEnrolment,
  type ProgrammeInvoicePage,
  type ProgrammePayer,
  type ProgrammePaymentIntent,
} from "@/lib/programmes/graphql";

type SummaryData = {
  clinicProgrammeBillingSummary: ClinicProgrammeBillingSummary;
};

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

type ConsultantClientsData = {
  consultantClients: Array<{
    patientId: string;
    patientName?: string | null;
    email?: string | null;
    phone?: string | null;
  }>;
};

type PaymentIntentData = {
  programmePaymentIntent: ProgrammePaymentIntent;
};

type PaymentIntentsData = {
  programmePaymentIntents: ProgrammePaymentIntent[];
};

type BillingWorkflow =
  | "overview"
  | "prices"
  | "payers"
  | "invoices"
  | "payments";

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

export function ProgrammeBillingDashboard({
  workflow = "overview",
}: {
  workflow?: BillingWorkflow;
}) {
  const { user } = useAuth();
  const canManageBilling = hasProgrammePermission(user, "billing.manage");
  const [programmeId, setProgrammeId] = useState("");
  const [enrolmentId, setEnrolmentId] = useState("");
  const [payerId, setPayerId] = useState("");
  const [priceId, setPriceId] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [payerPatientId, setPayerPatientId] = useState("");
  const [currencyInput, setCurrencyInput] = useState("ZMW");
  const [payerName, setPayerName] = useState("");
  const [payerType, setPayerType] = useState("patient");
  const [payerPhone, setPayerPhone] = useState("");
  const [payerContactName, setPayerContactName] = useState("");
  const [payerContactEmail, setPayerContactEmail] = useState("");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [reason, setReason] = useState("");
  const [cashReference, setCashReference] = useState("");
  const [cashNote, setCashNote] = useState("");
  const [paymentId, setPaymentId] = useState("");
  const [adminError, setAdminError] = useState<string | null>(null);
  const [actionModal, setActionModal] = useState<
    "payer" | "invoice" | "payment" | null
  >(null);
  const [invoiceAction, setInvoiceAction] = useState<"assign" | "generate">(
    "assign",
  );
  const [selectedPayer, setSelectedPayer] = useState<ProgrammePayer | null>(
    null,
  );
  const [selectedInvoiceAction, setSelectedInvoiceAction] = useState<{
    invoice: ProgrammeInvoicePage["items"][number];
    action: "cancel" | "void" | "cash";
  } | null>(null);
  const organizationOptions = useMemo(() => {
    const memberships = user?.clinicAccess?.memberships ?? [];
    const seen = new Set<string>();
    return memberships
      .filter((membership) => membership?.organizationId)
      .map((membership) => ({
        value: membership.organizationId as string,
        label: membership.organizationName ?? "Organization",
        description: membership.tenantName ?? undefined,
        badge: titleCase(membership.role),
      }))
      .filter((option) => {
        if (seen.has(option.value)) return false;
        seen.add(option.value);
        return true;
      });
  }, [user?.clinicAccess?.memberships]);

  const programmesQuery = useQuery<ProgrammesData>(
    CLINIC_CARE_PROGRAMMES_QUERY,
    {
      fetchPolicy: "cache-and-network",
    },
  );
  const summaryQuery = useQuery<SummaryData>(
    CLINIC_PROGRAMME_BILLING_SUMMARY_QUERY,
    {
      variables: { programmeId: programmeId || undefined },
      skip: workflow !== "overview",
      fetchPolicy: "cache-and-network",
    },
  );
  const enrolmentsQuery = useQuery<EnrolmentsData>(
    CLINIC_PROGRAMME_ENROLMENTS_QUERY,
    {
      variables: { programmeId: programmeId || undefined },
      skip:
        !programmeId || (workflow !== "overview" && workflow !== "invoices"),
      fetchPolicy: "cache-and-network",
    },
  );
  const invoicesQuery = useQuery<InvoicesData>(PROGRAMME_INVOICES_QUERY, {
    variables: {
      programmeId: programmeId || undefined,
      enrolmentId: enrolmentId || undefined,
      payerId: payerId || undefined,
      limit: 25,
    },
    skip: workflow !== "overview" && workflow !== "invoices",
    fetchPolicy: "cache-and-network",
  });
  const pricesQuery = useQuery<PricesData>(PROGRAMME_PRICES_QUERY, {
    variables: { programmeId: programmeId || undefined },
    skip: workflow !== "overview" && workflow !== "invoices",
    fetchPolicy: "cache-and-network",
  });
  const payersQuery = useQuery<PayersData>(PROGRAMME_PAYERS_QUERY, {
    variables: {
      organizationId: organizationId || undefined,
      active: workflow === "payers" ? undefined : true,
    },
    skip:
      workflow !== "overview" &&
      workflow !== "payers" &&
      workflow !== "invoices",
    fetchPolicy: "cache-and-network",
  });
  const patientsQuery = useQuery<ConsultantClientsData>(
    CONSULTANT_CLIENTS_QUERY,
    {
      variables: { limit: 50 },
      skip: workflow !== "payers",
      fetchPolicy: "cache-and-network",
    },
  );
  const paymentIntentQuery = useQuery<PaymentIntentData>(
    PROGRAMME_PAYMENT_INTENT_QUERY,
    {
      variables: { paymentId },
      skip: workflow !== "payments" || !paymentId.trim(),
      fetchPolicy: "network-only",
    },
  );
  const paymentIntentsQuery = useQuery<PaymentIntentsData>(
    PROGRAMME_PAYMENT_INTENTS_QUERY,
    {
      variables: {
        programmeId: programmeId || undefined,
        enrolmentId: enrolmentId || undefined,
        payerId: payerId || undefined,
        limit: 50,
      },
      skip: workflow !== "overview" && workflow !== "payments",
      fetchPolicy: "cache-and-network",
    },
  );
  const [createPayer, createPayerState] = useMutation(
    CREATE_PROGRAMME_PAYER_MUTATION,
  );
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

  const summary = summaryQuery.data?.clinicProgrammeBillingSummary;
  const invoices = invoicesQuery.data?.programmeInvoices.items ?? [];
  const prices = pricesQuery.data?.managedProgrammePrices ?? [];
  const programmes = programmesQuery.data?.clinicCareProgrammes ?? [];
  const enrolments = enrolmentsQuery.data?.clinicProgrammeEnrolments ?? [];
  const payers = payersQuery.data?.programmePayers ?? [];
  const paymentIntents =
    paymentIntentsQuery.data?.programmePaymentIntents ?? [];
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
  const patientOptions = (patientsQuery.data?.consultantClients ?? []).map(
    (patient) => ({
      value: patient.patientId,
      label: patient.patientName || patient.email || "Patient",
      description: [patient.email, patient.phone].filter(Boolean).join(" · "),
    }),
  );
  const paymentIntentOptions = paymentIntents.map((intent) => {
    const invoice = invoices.find(
      (candidate) => candidate.id === intent.programmeInvoiceId,
    );
    return {
      value: intent.id,
      label: invoice?.invoiceNumber ?? `Payment ${intent.id.slice(0, 8)}`,
      description: [
        invoice?.payer.displayName,
        money(intent.amount, intent.currency),
        titleCase(intent.method),
        intent.confirmedAt
          ? `Confirmed ${formatDate(intent.confirmedAt)}`
          : null,
      ]
        .filter(Boolean)
        .join(" · "),
      badge: titleCase(intent.status),
    };
  });
  const firstCurrency = summary?.amountsByCurrency[0];
  const currency = firstCurrency?.currency ?? invoices[0]?.currency ?? "ZMW";
  const outstanding = firstCurrency?.outstandingBalance ?? "0";
  const collected = firstCurrency?.amountCollected ?? "0";
  const saving =
    createPayerState.loading ||
    assignPayerState.loading ||
    generateInvoiceState.loading ||
    issueInvoiceState.loading ||
    cancelInvoiceState.loading ||
    voidInvoiceState.loading ||
    recordCashPaymentState.loading;
  const showAdminPanel = workflow !== "overview";
  const showPayerWorkflow = workflow === "payers";
  const showInvoiceWorkflow = workflow === "invoices";
  const showPaymentWorkflow = workflow === "payments";
  const showPricesList = workflow === "overview";
  const showInvoicesList = workflow === "overview" || workflow === "invoices";

  function mapError(error: unknown) {
    if (error instanceof Error) return error.message;
    return "Billing request failed.";
  }

  if (workflow === "prices") {
    return (
      <div className="space-y-5">
        {programmeId ? (
          <>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setProgrammeId("")}
            >
              ← All care programmes
            </Button>
            <ProgrammePricingPanel programmeId={programmeId} />
          </>
        ) : (
          <Panel>
            <PanelHeader>
              <PanelTitle icon={CreditCard} count={programmes.length}>
                Care programmes
              </PanelTitle>
            </PanelHeader>
            {programmesQuery.error ? (
              <PanelEmpty className="text-danger">
                {mapError(programmesQuery.error)}
              </PanelEmpty>
            ) : programmesQuery.loading && programmes.length === 0 ? (
              <PanelEmpty>Loading care programmes…</PanelEmpty>
            ) : programmes.length === 0 ? (
              <PanelEmpty>No care programmes found.</PanelEmpty>
            ) : (
              <PanelList>
                {programmes.map((programme) => (
                  <button
                    key={programme.id}
                    type="button"
                    onClick={() => setProgrammeId(programme.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-background"
                  >
                    <span>
                      <span className="block text-sm font-semibold text-text">
                        {programme.name}
                      </span>
                      <span className="mt-1 block text-xs text-muted">
                        {programme.code || "No programme code"}
                      </span>
                    </span>
                    <Badge variant={statusVariant(programme.status)}>
                      {titleCase(programme.status)}
                    </Badge>
                  </button>
                ))}
              </PanelList>
            )}
          </Panel>
        )}
      </div>
    );
  }

  async function refetchBilling() {
    if (workflow === "overview") {
      await Promise.all([
        summaryQuery.refetch(),
        invoicesQuery.refetch(),
        pricesQuery.refetch(),
        payersQuery.refetch(),
        paymentIntentsQuery.refetch(),
      ]);
      return;
    }
    if (workflow === "payers") {
      await payersQuery.refetch();
      return;
    }
    if (workflow === "payments") {
      await paymentIntentsQuery.refetch();
      return;
    }
    if (workflow === "invoices") {
      await Promise.all([
        invoicesQuery.refetch(),
        pricesQuery.refetch(),
        payersQuery.refetch(),
        enrolmentsQuery.refetch(),
      ]);
    }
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

  async function handleCreatePayer(event: FormEvent) {
    event.preventDefault();
    if (!organizationId.trim()) return;
    const saved = await run(() =>
      createPayer({
        variables: {
          data: {
            organizationId: organizationId.trim(),
            payerType,
            displayName: payerName || undefined,
            patientId:
              payerType.toLowerCase() === "patient"
                ? payerPatientId || undefined
                : undefined,
            mobileMoneyPhone: payerPhone || undefined,
            billingContactName: payerContactName || undefined,
            billingContactEmail: payerContactEmail || undefined,
            currency: currencyInput,
            active: true,
          },
        },
      }),
    );
    if (saved) {
      setActionModal(null);
      setPayerName("");
      setPayerPhone("");
      setPayerPatientId("");
      setPayerContactName("");
      setPayerContactEmail("");
    }
  }

  async function handleAssignPayer(event: FormEvent) {
    event.preventDefault();
    if (!enrolmentId.trim() || !payerId.trim() || !priceId.trim()) return;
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
    if (!enrolmentId.trim()) return;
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

  if (workflow === "overview" && summaryQuery.loading && !summary) {
    return <div className="h-96 animate-pulse rounded-lg bg-border/40" />;
  }

  if (workflow === "overview" && (summaryQuery.error || !summary)) {
    return (
      <Panel>
        <PanelBody className="flex items-center gap-3 text-warning">
          <AlertTriangle className="size-5" />
          <p className="text-sm">Unable to load programme billing summary.</p>
        </PanelBody>
      </Panel>
    );
  }

  return (
    <div className="space-y-6">
      {workflow === "overview" && summary ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label="Collected"
            value={money(collected, currency)}
            sublabel={`${summary.invoicesPaid} paid invoices`}
            icon={ReceiptText}
            tone="success"
          />
          <StatTile
            label="Outstanding"
            value={money(outstanding, currency)}
            sublabel={`${summary.invoicesOverdue} overdue invoices`}
            icon={ReceiptText}
            tone={summary.invoicesOverdue > 0 ? "danger" : "neutral"}
          />
          <StatTile
            label="Billing Setup"
            value={summary.pendingBillingSetup}
            sublabel={`${summary.activeBillableEnrolments} active billable enrolments`}
            icon={ReceiptText}
            tone={summary.pendingBillingSetup > 0 ? "warning" : "success"}
          />
          <StatTile
            label="Entitlements"
            value={summary.entitlementsActive}
            sublabel={`${summary.entitlementsInGrace} in grace`}
            icon={ReceiptText}
            tone={
              summary.entitlementsCommerciallySuspended > 0
                ? "warning"
                : "success"
            }
          />
        </div>
      ) : null}

      {workflow === "overview" ? (
        <Panel>
          <PanelHeader>
            <PanelTitle icon={CreditCard}>Billing workflows</PanelTitle>
            <div className="flex flex-wrap gap-2">
              <Button href="/consultant/billing/prices" size="sm">
                Manage prices
              </Button>
              <Button
                href="/consultant/billing/payers"
                size="sm"
                variant="secondary"
              >
                Set up payers
              </Button>
              <Button
                href="/consultant/billing/invoices"
                size="sm"
                variant="secondary"
              >
                Issue invoices
              </Button>
              <Button
                href="/consultant/billing/payments"
                size="sm"
                variant="secondary"
              >
                Refresh payments
              </Button>
            </div>
          </PanelHeader>
        </Panel>
      ) : null}

      {showAdminPanel ? (
        <Panel>
          <PanelHeader>
            <PanelTitle icon={CreditCard}>
              {showPayerWorkflow
                ? "Payer setup"
                : showInvoiceWorkflow
                  ? "Invoice workflow"
                  : "Payment status refresh"}
            </PanelTitle>
            {showPayerWorkflow ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setAdminError(null);
                  setActionModal("payer");
                }}
              >
                <Plus className="size-4" /> Add payer
              </Button>
            ) : null}
            {showInvoiceWorkflow ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setAdminError(null);
                  setInvoiceAction("assign");
                  setActionModal("invoice");
                }}
              >
                <Plus className="size-4" /> Set up billing
              </Button>
            ) : null}
            {showPaymentWorkflow ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void paymentIntentsQuery.refetch()}
              >
                Refresh payments
              </Button>
            ) : null}
          </PanelHeader>
          <PanelBody className="space-y-5">
            {adminError ? (
              <p className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
                {adminError}
              </p>
            ) : null}
            {showPayerWorkflow ? (
              <div>
                {payersQuery.loading && payers.length === 0 ? (
                  <PanelEmpty>Loading payers…</PanelEmpty>
                ) : payersQuery.error ? (
                  <PanelEmpty className="text-danger">
                    Unable to load payers. Please refresh and try again.
                  </PanelEmpty>
                ) : payers.length === 0 ? (
                  <PanelEmpty>No payers have been created yet.</PanelEmpty>
                ) : (
                  <PanelList>
                    {payers.map((payer) => (
                      <button
                        key={payer.id}
                        type="button"
                        onClick={() => setSelectedPayer(payer)}
                        className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-background"
                      >
                        <span>
                          <span className="block text-sm font-semibold text-text">
                            {payer.displayName}
                          </span>
                          <span className="mt-1 block text-xs text-muted">
                            {titleCase(payer.payerType)}
                            {payer.mobileMoneyPhone
                              ? ` · ${payer.mobileMoneyPhone}`
                              : ""}
                            {payer.billingContactEmail
                              ? ` · ${payer.billingContactEmail}`
                              : ""}
                          </span>
                        </span>
                        <Badge variant={payer.active ? "success" : "secondary"}>
                          {payer.active ? "Active" : "Inactive"}
                        </Badge>
                      </button>
                    ))}
                  </PanelList>
                )}
              </div>
            ) : null}

            {showInvoiceWorkflow ? (
              <p className="text-sm text-muted">
                Choose a programme, patient enrolment, payer, and price in the
                setup dialog to attach billing or create an invoice.
              </p>
            ) : null}

            {showPaymentWorkflow ? (
              <div>
                {paymentIntentsQuery.loading && paymentIntents.length === 0 ? (
                  <PanelEmpty>Loading payments…</PanelEmpty>
                ) : paymentIntentsQuery.error ? (
                  <PanelEmpty className="text-danger">
                    Unable to load payment statuses.
                  </PanelEmpty>
                ) : paymentIntents.length === 0 ? (
                  <PanelEmpty>No payment intents found.</PanelEmpty>
                ) : (
                  <PanelList>
                    {paymentIntents.map((intent) => {
                      const invoice = invoices.find(
                        (candidate) =>
                          candidate.id === intent.programmeInvoiceId,
                      );
                      return (
                        <button
                          key={intent.id}
                          type="button"
                          onClick={() => {
                            setPaymentId(intent.id);
                            setActionModal("payment");
                          }}
                          className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-background"
                        >
                          <span>
                            <span className="block text-sm font-semibold text-text">
                              {invoice?.invoiceNumber ??
                                `Payment ${intent.id.slice(0, 8)}`}
                            </span>
                            <span className="mt-1 block text-xs text-muted">
                              {invoice?.payer.displayName ??
                                titleCase(intent.method)}{" "}
                              · {money(intent.amount, intent.currency)}
                            </span>
                          </span>
                          <Badge variant={statusVariant(intent.status)}>
                            {titleCase(intent.status)}
                          </Badge>
                        </button>
                      );
                    })}
                  </PanelList>
                )}
              </div>
            ) : null}
          </PanelBody>
        </Panel>
      ) : null}

      {actionModal === "payer" ? (
        <DetailModal
          title="Add payer"
          subtitle="Create the person or organization responsible for programme invoices."
          onClose={() => setActionModal(null)}
          className="sm:max-w-2xl"
        >
          <form onSubmit={handleCreatePayer} className="space-y-4">
            <SearchableSelector
              id="payer-organization"
              label="Clinic / organization *"
              value={organizationId}
              options={organizationOptions}
              placeholder="Select organization"
              emptyLabel="No organizations found in your session"
              disabled={!canManageBilling}
              onChange={setOrganizationId}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium text-text">
                Payer type
                <Select
                  value={payerType}
                  onChange={(event) => {
                    setPayerType(event.target.value);
                    if (event.target.value !== "patient") setPayerPatientId("");
                  }}
                  options={PROGRAMME_PAYER_TYPE_OPTIONS}
                  aria-label="Payer type"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-text">
                Payer display name *
                <Input
                  required
                  value={payerName}
                  onChange={(event) => setPayerName(event.target.value)}
                  placeholder="e.g. Jane Banda"
                />
              </label>
              <div className="sm:col-span-2">
                <SearchableSelector
                  id="payer-patient"
                  label="Patient (when payer is a patient)"
                  value={payerPatientId}
                  options={patientOptions}
                  placeholder="Search patient"
                  emptyLabel={
                    patientsQuery.loading
                      ? "Loading patients…"
                      : "No patients found"
                  }
                  disabled={
                    !canManageBilling || payerType.toLowerCase() !== "patient"
                  }
                  onChange={setPayerPatientId}
                />
              </div>
              <label className="space-y-1.5 text-sm font-medium text-text">
                Mobile money phone (optional)
                <Input
                  value={payerPhone}
                  onChange={(event) => setPayerPhone(event.target.value)}
                  placeholder="e.g. +260…"
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-text">
                Billing contact name (optional)
                <Input
                  value={payerContactName}
                  onChange={(event) => setPayerContactName(event.target.value)}
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium text-text">
                Billing contact email (optional)
                <Input
                  type="email"
                  value={payerContactEmail}
                  onChange={(event) => setPayerContactEmail(event.target.value)}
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
                  !organizationId ||
                  !payerName.trim() ||
                  (payerType === "patient" && !payerPatientId)
                }
              >
                Create payer
              </Button>
            </div>
          </form>
        </DetailModal>
      ) : null}

      {selectedPayer ? (
        <DetailModal
          title={selectedPayer.displayName}
          subtitle={`${titleCase(selectedPayer.payerType)} payer`}
          onClose={() => setSelectedPayer(null)}
          className="sm:max-w-xl"
        >
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ["Status", selectedPayer.active ? "Active" : "Inactive"],
              ["Currency", selectedPayer.currency],
              [
                "Mobile money",
                selectedPayer.mobileMoneyPhone || "Not provided",
              ],
              [
                "Billing contact",
                selectedPayer.billingContactName || "Not provided",
              ],
              ["Email", selectedPayer.billingContactEmail || "Not provided"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-medium text-muted">{label}</dt>
                <dd className="mt-1 break-words text-sm text-text">{value}</dd>
              </div>
            ))}
          </dl>
        </DetailModal>
      ) : null}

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
                      !priceId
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
                    disabled={!canManageBilling || saving || !enrolmentId}
                  >
                    Create invoice
                  </Button>
                </div>
              </form>
            )}
          </div>
        </DetailModal>
      ) : null}

      {actionModal === "payment" ? (
        <DetailModal
          title="Payment status"
          subtitle="Payment intent details and latest gateway status."
          onClose={() => setActionModal(null)}
          className="sm:max-w-xl"
        >
          {paymentIntentQuery.loading ? (
            <PanelEmpty>Refreshing payment status…</PanelEmpty>
          ) : paymentIntentQuery.error ? (
            <PanelEmpty className="text-danger">
              {mapError(paymentIntentQuery.error)}
            </PanelEmpty>
          ) : paymentIntentQuery.data?.programmePaymentIntent ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold text-text">
                  {money(
                    paymentIntentQuery.data.programmePaymentIntent.amount,
                    paymentIntentQuery.data.programmePaymentIntent.currency,
                  )}
                </h3>
                <Badge
                  variant={statusVariant(
                    paymentIntentQuery.data.programmePaymentIntent.status,
                  )}
                >
                  {titleCase(
                    paymentIntentQuery.data.programmePaymentIntent.status,
                  )}
                </Badge>
              </div>
              <p className="text-sm text-muted">
                {titleCase(
                  paymentIntentQuery.data.programmePaymentIntent.method,
                )}{" "}
                ·{" "}
                {titleCase(
                  paymentIntentQuery.data.programmePaymentIntent.purpose,
                )}
              </p>
              {paymentIntentQuery.data.programmePaymentIntent.failureReason ? (
                <p className="rounded-lg bg-danger/5 p-3 text-sm text-danger">
                  {paymentIntentQuery.data.programmePaymentIntent.failureReason}
                </p>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void paymentIntentQuery.refetch()}
              >
                Refresh status
              </Button>
            </div>
          ) : (
            <PanelEmpty>Payment details are not available.</PanelEmpty>
          )}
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

      {showPricesList ? (
        <Panel>
          <PanelHeader>
            <PanelTitle icon={ReceiptText} count={prices.length}>
              Programme Prices
            </PanelTitle>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void pricesQuery.refetch()}
            >
              Refresh
            </Button>
          </PanelHeader>
          {prices.length === 0 ? (
            <PanelEmpty>
              No programme prices found for the current filter.
            </PanelEmpty>
          ) : (
            <PanelList>
              {prices.map((price) => (
                <button
                  key={price.id}
                  type="button"
                  onClick={() => setPriceId(price.id)}
                  className="block w-full px-5 py-4 text-left transition-colors hover:bg-background"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="break-words text-sm font-semibold text-text">
                      {price.name}
                    </p>
                    <Badge variant={price.active ? "success" : "secondary"}>
                      {price.active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {money(price.amount, price.currency)} ·{" "}
                    {titleCase(price.billingModel)} ·{" "}
                    {titleCase(price.billingInterval)}
                  </p>
                </button>
              ))}
            </PanelList>
          )}
        </Panel>
      ) : null}

      {showInvoicesList ? (
        <Panel>
          <PanelHeader>
            <PanelTitle icon={ReceiptText} count={invoices.length}>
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
          </PanelHeader>
          {invoicesQuery.loading && invoices.length === 0 ? (
            <PanelBody>
              <div className="h-32 animate-pulse rounded-lg bg-border/40" />
            </PanelBody>
          ) : invoicesQuery.error ? (
            <PanelEmpty className="text-warning">
              Unable to load programme invoices.
            </PanelEmpty>
          ) : invoices.length === 0 ? (
            <PanelEmpty>
              No programme invoices have been generated yet.
            </PanelEmpty>
          ) : (
            <PanelList>
              {invoices.map((invoice) => (
                <div key={invoice.id} className="px-5 py-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="break-all text-sm font-semibold text-text">
                        {invoice.invoiceNumber}
                      </p>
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
        </Panel>
      ) : null}
    </div>
  );
}
