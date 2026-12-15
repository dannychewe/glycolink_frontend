"use client";

import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Check, CreditCard, Pencil, Plus, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Panel,
  PanelBody,
  PanelEmpty,
  PanelHeader,
  PanelTitle,
} from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DetailModal } from "@/components/ui/detail-modal";
import { useAuth } from "@/features/auth/auth-context";
import { getGraphQLErrorMessage } from "@/lib/auth/session";
import {
  PROGRAMME_BILLING_INTERVAL_OPTIONS,
  PROGRAMME_PRICE_BILLING_MODEL_OPTIONS,
} from "@/lib/payments/choices";
import {
  CREATE_PROGRAMME_PRICE_MUTATION,
  DEACTIVATE_PROGRAMME_PRICE_MUTATION,
  PROGRAMME_PRICES_QUERY,
  UPDATE_PROGRAMME_PRICE_MUTATION,
  type ProgrammePrice,
} from "@/lib/programmes/graphql";
import { hasProgrammePermission } from "@/lib/programmes/permissions";

type PricesData = { managedProgrammePrices: ProgrammePrice[] };
type PriceForm = {
  name: string;
  description: string;
  currency: string;
  amount: string;
  billingModel: string;
  billingInterval: string;
  effectiveStartDate: string;
  effectiveEndDate: string;
  includedServiceSummary: string;
};

function todayLocal() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function emptyForm(): PriceForm {
  return {
    name: "",
    description: "",
    currency: "ZMW",
    amount: "",
    billingModel: "monthly",
    billingInterval: "month",
    effectiveStartDate: todayLocal(),
    effectiveEndDate: "",
    includedServiceSummary: "",
  };
}

const billingIntervalOptions = [
  { value: "month", label: "Monthly" },
  ...PROGRAMME_BILLING_INTERVAL_OPTIONS.filter(
    (option) => option.value !== "monthly",
  ),
];

function money(price: ProgrammePrice) {
  const amount = Number(price.amount);
  if (!Number.isFinite(amount)) return `${price.currency} ${price.amount}`;
  return new Intl.NumberFormat("en-ZM", {
    style: "currency",
    currency: price.currency,
  }).format(amount);
}

function displayDate(value?: string | null) {
  if (!value) return "No end date";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-ZM", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

export function ProgrammePricingPanel({
  programmeId,
}: {
  programmeId: string;
}) {
  const { user } = useAuth();
  const canManage = hasProgrammePermission(user, "billing.manage");
  const [form, setForm] = useState<PriceForm>(emptyForm);
  const [editing, setEditing] = useState<ProgrammePrice | null>(null);
  const [deactivating, setDeactivating] = useState<ProgrammePrice | null>(null);
  const [priceDialogOpen, setPriceDialogOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const query = useQuery<PricesData>(PROGRAMME_PRICES_QUERY, {
    variables: { programmeId },
    fetchPolicy: "cache-and-network",
  });
  const [createPrice, createState] = useMutation(
    CREATE_PROGRAMME_PRICE_MUTATION,
  );
  const [updatePrice, updateState] = useMutation(
    UPDATE_PROGRAMME_PRICE_MUTATION,
  );
  const [deactivatePrice, deactivateState] = useMutation(
    DEACTIVATE_PROGRAMME_PRICE_MUTATION,
  );
  const prices = useMemo(
    () =>
      [...(query.data?.managedProgrammePrices ?? [])].sort(
        (a, b) =>
          Number(b.active) - Number(a.active) ||
          b.versionNumber - a.versionNumber ||
          b.createdAt.localeCompare(a.createdAt),
      ),
    [query.data?.managedProgrammePrices],
  );
  const saving = createState.loading || updateState.loading;
  const currentPrices = prices.filter((price) => price.active);
  const priceHistory = prices.filter((price) => !price.active);

  function startEdit(price: ProgrammePrice) {
    setError(null);
    setNotice(null);
    setEditing(price);
    setForm({
      name: price.name,
      description: price.description ?? "",
      currency: price.currency,
      amount: String(price.amount),
      // The API exposes enum values in uppercase; form options use stored lowercase values.
      billingModel: price.billingModel.toLowerCase(),
      billingInterval: price.billingInterval ?? "",
      effectiveStartDate: price.effectiveStartDate.slice(0, 10),
      effectiveEndDate: price.effectiveEndDate?.slice(0, 10) ?? "",
      includedServiceSummary: price.includedServiceSummary ?? "",
    });
    setPriceDialogOpen(true);
  }

  function resetForm() {
    setEditing(null);
    setForm(emptyForm());
    setError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const amount = Number(form.amount);
    if (!form.name.trim()) {
      setError("Enter a name for this price.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (!form.effectiveStartDate) {
      setError("Choose when this price takes effect.");
      return;
    }
    if (
      form.effectiveEndDate &&
      form.effectiveEndDate < form.effectiveStartDate
    ) {
      setError("The end date must be on or after the start date.");
      return;
    }
    const data = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      currency: form.currency.trim().toUpperCase(),
      amount: String(amount),
      billingModel: form.billingModel,
      billingInterval: form.billingInterval || null,
      effectiveStartDate: form.effectiveStartDate,
      effectiveEndDate: form.effectiveEndDate || null,
      includedServiceSummary: form.includedServiceSummary.trim() || null,
    };
    try {
      if (editing) {
        await updatePrice({ variables: { priceId: editing.id, data } });
        setNotice(
          "Price updated. The previous version remains in the programme history.",
        );
      } else {
        await createPrice({
          variables: { programmeId, data: { ...data, approved: true } },
        });
        setNotice("Price added to this programme.");
      }
      resetForm();
      setPriceDialogOpen(false);
      await query.refetch();
    } catch (err) {
      setError(
        getGraphQLErrorMessage(
          err,
          "Could not save this programme price. Please try again.",
        ),
      );
    }
  }

  async function confirmDeactivate() {
    if (!deactivating) return;
    setError(null);
    setNotice(null);
    try {
      await deactivatePrice({ variables: { priceId: deactivating.id } });
      setNotice(`${deactivating.name} has been deactivated.`);
      setDeactivating(null);
      await query.refetch();
    } catch (err) {
      setError(
        getGraphQLErrorMessage(
          err,
          "Could not deactivate this price. Please try again.",
        ),
      );
    }
  }

  return (
    <div className="space-y-5">
      <Panel>
        <PanelHeader>
          <PanelTitle icon={CreditCard}>Programme pricing</PanelTitle>
          {canManage ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                resetForm();
                setNotice(null);
                setPriceDialogOpen(true);
              }}
            >
              <Plus className="size-4" /> Add price
            </Button>
          ) : null}
        </PanelHeader>
        <PanelBody>
          <p className="mb-4 text-sm text-muted">
            Set the price patients or sponsors are billed for this programme.
            New versions preserve the existing billing history.
          </p>
          {notice ? (
            <p role="status" className="mb-4 text-sm text-success">
              {notice}
            </p>
          ) : null}
          {error && !deactivating ? (
            <p role="alert" className="mb-4 text-sm text-danger">
              {error}
            </p>
          ) : null}
          {query.error ? (
            <PanelEmpty>
              <p role="alert" className="text-danger">
                {getGraphQLErrorMessage(
                  query.error,
                  "Could not load programme prices.",
                )}
              </p>
              <Button
                className="mt-3"
                size="sm"
                variant="secondary"
                onClick={() => void query.refetch()}
              >
                <RefreshCw className="size-4" /> Try again
              </Button>
            </PanelEmpty>
          ) : query.loading && !query.data ? (
            <PanelEmpty>Loading prices…</PanelEmpty>
          ) : currentPrices.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {currentPrices.map((price) => (
                <article key={price.id} className="rounded-2xl border border-border bg-surface p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-text">{price.name}</h3>
                        <Badge variant="success">Active</Badge>
                      </div>
                      <p className="mt-3 font-display text-3xl font-medium text-ink">
                        {money(price)}
                      </p>
                      <p className="mt-1 text-sm capitalize text-muted">
                        {price.billingModel.replaceAll("_", " ").toLowerCase()}
                        {price.billingInterval ? ` · ${price.billingInterval}` : ""}
                      </p>
                    </div>
                    <span className="rounded-xl bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-800">
                      v{price.versionNumber}
                    </span>
                  </div>
                  {price.description ? (
                    <p className="mt-4 text-sm leading-6 text-text-secondary">{price.description}</p>
                  ) : null}
                  {price.includedServiceSummary ? (
                    <p className="mt-3 border-t border-border pt-3 text-sm leading-6 text-muted">
                      {price.includedServiceSummary}
                    </p>
                  ) : null}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                    <p className="text-xs text-muted">
                      Effective {displayDate(price.effectiveStartDate)}
                      {price.effectiveEndDate ? ` to ${displayDate(price.effectiveEndDate)}` : " onward"}
                    </p>
                    {canManage ? (
                      <div className="flex gap-2">
                        <Button type="button" size="sm" variant="secondary" onClick={() => startEdit(price)}>
                          <Pencil className="size-4" /> Edit price
                        </Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => setDeactivating(price)}>
                          Deactivate
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <PanelEmpty>
              No active prices are configured for this programme yet.
            </PanelEmpty>
          )}
          {priceHistory.length ? (
            <div className="mt-5 border-t border-border pt-4">
              <button
                type="button"
                aria-expanded={showHistory}
                onClick={() => setShowHistory((visible) => !visible)}
                className="flex w-full items-center justify-between gap-3 text-left text-sm font-semibold text-text hover:text-primary-800"
              >
                <span>Price history <span className="font-normal text-muted">({priceHistory.length})</span></span>
                <span aria-hidden="true">{showHistory ? "−" : "+"}</span>
              </button>
              {showHistory ? (
                <div className="mt-3 divide-y divide-border rounded-xl border border-border">
                  {priceHistory.map((price) => (
                    <div key={price.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-text">{price.name} <span className="text-muted">· v{price.versionNumber}</span></p>
                        <p className="mt-1 text-xs text-muted">
                          {price.billingModel.replaceAll("_", " ").toLowerCase()} · Effective {displayDate(price.effectiveStartDate)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-text">{money(price)}</span>
                        <Badge variant="secondary">Historical</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          {!canManage ? (
            <p className="mt-4 text-xs text-muted">
              You have view access to pricing. A billing administrator can add
              or change prices.
            </p>
          ) : null}
        </PanelBody>
      </Panel>

      {canManage && priceDialogOpen ? (
        <DetailModal
          title={editing ? `Update price · ${editing.name}` : "Add a programme price"}
          subtitle={editing ? "Saving creates a new version and keeps the previous price in history." : "Set the amount and billing schedule for this care programme."}
          onClose={() => {
            setPriceDialogOpen(false);
            resetForm();
          }}
          className="sm:max-w-2xl"
        >
          {!editing && prices.length > 0 ? (
            <p className="mb-4 rounded-xl bg-primary-50 px-4 py-3 text-sm leading-6 text-primary-900">
              Add another pricing option, or edit a current price to create its next version.
            </p>
          ) : null}
            <form className="space-y-4" onSubmit={submit}>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="programme-price-name">Price name *</Label>
                  <Input
                    id="programme-price-name"
                    required
                    maxLength={120}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Monthly care package"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="programme-price-amount">Amount (ZMW) *</Label>
                  <Input
                    id="programme-price-amount"
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                    placeholder="e.g. 500"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="programme-price-model">Billing model *</Label>
                  <Select
                    id="programme-price-model"
                    value={form.billingModel}
                    options={PROGRAMME_PRICE_BILLING_MODEL_OPTIONS}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        billingModel: e.target.value,
                        billingInterval:
                          e.target.value === "monthly"
                            ? "month"
                            : e.target.value === "one_time"
                              ? "once"
                              : "",
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="programme-price-interval">
                    Billing interval
                  </Label>
                  <Select
                    id="programme-price-interval"
                    value={form.billingInterval}
                    options={billingIntervalOptions}
                    placeholder="Select interval"
                    disabled={form.billingModel === "monthly"}
                    onChange={(e) =>
                      setForm({ ...form, billingInterval: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="programme-price-start">
                    Effective from *
                  </Label>
                  <Input
                    id="programme-price-start"
                    required
                    type="date"
                    value={form.effectiveStartDate}
                    onChange={(e) =>
                      setForm({ ...form, effectiveStartDate: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="programme-price-end">
                    Effective until (optional)
                  </Label>
                  <Input
                    id="programme-price-end"
                    type="date"
                    min={form.effectiveStartDate}
                    value={form.effectiveEndDate}
                    onChange={(e) =>
                      setForm({ ...form, effectiveEndDate: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="programme-price-description">
                  Description (optional)
                </Label>
                <Textarea
                  id="programme-price-description"
                  maxLength={1000}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Short description shown with this price."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="programme-price-includes">
                  What&apos;s included (optional)
                </Label>
                <Textarea
                  id="programme-price-includes"
                  maxLength={2000}
                  value={form.includedServiceSummary}
                  onChange={(e) =>
                    setForm({ ...form, includedServiceSummary: e.target.value })
                  }
                  placeholder="Summarize the services covered by this price."
                />
              </div>
              {error ? (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p role="status" className="text-sm text-success">
                  {notice}
                </p>
              ) : null}
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  className="mr-2"
                  onClick={() => {
                    setPriceDialogOpen(false);
                    resetForm();
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={saving || !form.name.trim() || !form.amount}
                >
                  <Check className="size-4" />
                  {saving
                    ? "Saving…"
                    : editing
                      ? "Save new version"
                      : "Save price"}
                </Button>
              </div>
            </form>
        </DetailModal>
      ) : null}

      {deactivating ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deactivate-price-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-white p-6 text-text shadow-subtle">
            <h2 id="deactivate-price-title" className="text-lg font-semibold">
              Deactivate price?
            </h2>
            <p className="mt-2 text-sm text-muted">
              {deactivating.name} will no longer be offered for new billing.
              Existing billing history will be kept.
            </p>
            {error ? (
              <p role="alert" className="mt-3 text-sm text-danger">
                {error}
              </p>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setDeactivating(null);
                  setError(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={deactivateState.loading}
                onClick={() => void confirmDeactivate()}
              >
                {deactivateState.loading ? "Deactivating…" : "Deactivate price"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
