"use client";

import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Check, CreditCard, Pencil, Plus, RefreshCw, X } from "lucide-react";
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

type PricesData = { programmePrices: ProgrammePrice[] };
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
      [...(query.data?.programmePrices ?? [])].sort(
        (a, b) =>
          Number(b.active) - Number(a.active) ||
          b.versionNumber - a.versionNumber ||
          b.createdAt.localeCompare(a.createdAt),
      ),
    [query.data?.programmePrices],
  );
  const saving = createState.loading || updateState.loading;

  function startEdit(price: ProgrammePrice) {
    setError(null);
    setNotice(null);
    setEditing(price);
    setForm({
      name: price.name,
      description: price.description ?? "",
      currency: price.currency,
      amount: String(price.amount),
      billingModel: price.billingModel,
      billingInterval: price.billingInterval ?? "",
      effectiveStartDate: price.effectiveStartDate.slice(0, 10),
      effectiveEndDate: price.effectiveEndDate?.slice(0, 10) ?? "",
      includedServiceSummary: price.includedServiceSummary ?? "",
    });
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
          ) : prices.length ? (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-background text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Billing</th>
                    <th className="px-4 py-3">Effective</th>
                    <th className="px-4 py-3">Version / status</th>
                    {canManage ? <th className="px-4 py-3">Actions</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-white">
                  {prices.map((price) => (
                    <tr key={price.id} className="align-top">
                      <td className="px-4 py-3">
                        <p className="font-medium text-text">{price.name}</p>
                        {price.description ? (
                          <p className="mt-1 max-w-xs whitespace-normal text-xs text-muted">
                            {price.description}
                          </p>
                        ) : null}
                        {price.includedServiceSummary ? (
                          <p className="mt-1 max-w-xs whitespace-normal text-xs text-muted">
                            Includes: {price.includedServiceSummary}
                          </p>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-text">
                        {money(price)}
                      </td>
                      <td className="px-4 py-3 text-text">
                        {price.billingModel.replaceAll("_", " ")}
                        {price.billingInterval
                          ? ` · ${price.billingInterval}`
                          : ""}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-text">
                        {displayDate(price.effectiveStartDate)} –{" "}
                        {displayDate(price.effectiveEndDate)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge
                            variant={price.active ? "success" : "secondary"}
                          >
                            {price.active ? "Active" : "Inactive"}
                          </Badge>
                          <Badge variant="secondary">
                            v{price.versionNumber}
                          </Badge>
                        </div>
                      </td>
                      {canManage ? (
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            {price.active ? (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => startEdit(price)}
                                  aria-label={`Edit ${price.name}`}
                                >
                                  <Pencil className="size-4" /> Edit
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setDeactivating(price)}
                                >
                                  Deactivate
                                </Button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <PanelEmpty>
              No prices are configured for this programme yet.
            </PanelEmpty>
          )}
          {!canManage ? (
            <p className="mt-4 text-xs text-muted">
              You have view access to pricing. A billing administrator can add
              or change prices.
            </p>
          ) : null}
        </PanelBody>
      </Panel>

      {canManage && (editing || notice === null) ? (
        <Panel>
          <PanelHeader>
            <PanelTitle>
              {editing ? `Update price · ${editing.name}` : "Add a price"}
            </PanelTitle>
            {editing ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={resetForm}
              >
                <X className="size-4" /> Cancel
              </Button>
            ) : null}
          </PanelHeader>
          <PanelBody>
            {!editing && prices.length > 0 ? (
              <p className="mb-4 text-xs text-muted">
                Adding another price creates a new tier. Use Edit to publish a
                new version of an existing active tier.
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
          </PanelBody>
        </Panel>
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
