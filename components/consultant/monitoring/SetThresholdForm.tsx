"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery } from "@apollo/client";
import { CheckCircle2 } from "lucide-react";
import {
  CONSULTANT_PATIENT_MONITORING_QUERY,
  SET_THRESHOLD_MUTATION,
  type ConsultantPatientMonitoring,
  type SetThresholdVariables,
} from "@/lib/monitoring/graphql";
import { CONSULTANT_CLIENTS_QUERY } from "@/lib/consultant/clients-graphql";
import { getGraphQLErrorMessage } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelector } from "@/components/ui/searchable-selector";

type ThresholdFormValues = {
  patientId: string;
  glucoseLow: number;
  glucoseHigh: number;
};

type ConsultantClient = {
  patientId: string;
  patientName: string | null;
  email: string | null;
  diabetesType: string | null;
};

export function SetThresholdForm() {
  const [succeeded, setSucceeded] = useState(false);
  const [patientSearch, setPatientSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<ConsultantClient | null>(null);
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(patientSearch), 250);
    return () => window.clearTimeout(timeout);
  }, [patientSearch]);
  const [setThreshold, { loading, error }] = useMutation<unknown, SetThresholdVariables>(SET_THRESHOLD_MUTATION);

  const { data: clientsData, loading: clientsLoading, error: clientsError, refetch: refetchClients } = useQuery<{
    consultantClients: ConsultantClient[];
  }>(CONSULTANT_CLIENTS_QUERY, {
    variables: { limit: 100, search: debouncedSearch.trim() || undefined },
    fetchPolicy: "cache-first",
  });

  const clients = useMemo(
    () => clientsData?.consultantClients ?? [],
    [clientsData?.consultantClients],
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ThresholdFormValues>({
    defaultValues: {
      patientId: "",
      glucoseLow: 3.9,
      glucoseHigh: 10.0,
    },
  });

  const patientId = watch("patientId");
  const glucoseLow = watch("glucoseLow");
  const monitoringQuery = useQuery<{
    consultantPatientMonitoring: ConsultantPatientMonitoring;
  }>(CONSULTANT_PATIENT_MONITORING_QUERY, {
    variables: { patientId: patientId || "", range: "month", limit: 1 },
    skip: !patientId,
    fetchPolicy: "cache-and-network",
  });
  const patientMonitoring = monitoringQuery.data?.consultantPatientMonitoring;
  const currentThreshold = patientMonitoring?.activeThreshold ?? null;
  useEffect(() => {
    if (!patientId) {
      reset({ patientId: "", glucoseLow: 3.9, glucoseHigh: 10.0 });
      return;
    }
    if (patientMonitoring?.patient.id !== patientId) return;
    reset({
      patientId,
      glucoseLow: Number(currentThreshold?.glucoseLow ?? 3.9),
      glucoseHigh: Number(currentThreshold?.glucoseHigh ?? 10.0),
    });
  }, [currentThreshold?.glucoseHigh, currentThreshold?.glucoseLow, patientId, patientMonitoring?.patient.id, reset]);
  const patientOptions = useMemo(() => [selectedClient, ...clients]
    .filter((client): client is ConsultantClient => Boolean(client))
    .filter((client, index, all) => all.findIndex((other) => other.patientId === client.patientId) === index)
    .map((client) => ({
    value: client.patientId,
    label: client.patientName ?? client.email ?? "Patient",
    description: [client.email, client.diabetesType?.replace(/_/g, " ")].filter(Boolean).join(" · "),
  })), [clients, selectedClient]);

  const onSubmit = handleSubmit(async (values) => {
    setSucceeded(false);
    try {
      await setThreshold({
        variables: {
          patientId: values.patientId,
          data: {
            type: "glucose",
            minValue: Number(values.glucoseLow),
            maxValue: Number(values.glucoseHigh),
          },
        },
      });
    } catch {
      return;
    }

    setSucceeded(true);
    setTimeout(() => setSucceeded(false), 4000);
    void monitoringQuery.refetch().catch(() => undefined);
  });

  return (
    <div className="rounded-lg border border-border bg-surface p-5 sm:p-6">
      <div className="mb-5 space-y-1">
        <h3 className="text-base font-semibold text-text">Patient glucose threshold</h3>
        <p className="text-sm text-muted">
          Configure alert thresholds for a patient. Readings outside this range will trigger alerts.
          Values in mmol/L.
        </p>
      </div>

      {error ? (
        <div className="mb-4 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3 text-sm text-warning">
          {getGraphQLErrorMessage(error, "Failed to set threshold. Please try again.")}
        </div>
      ) : null}

      {succeeded ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-success/30 bg-success/5 px-4 py-3 text-sm text-success">
          <CheckCircle2 className="size-4 shrink-0" />
          Threshold updated successfully.
        </div>
      ) : null}

      <form className="grid gap-4 sm:grid-cols-2" onSubmit={onSubmit}>
        <div className="space-y-2 sm:col-span-2">
          <input
            type="hidden"
            id="patient-id"
            {...register("patientId", { required: "Please select a patient." })}
          />
          <SearchableSelector
            id="threshold-patient"
            label="Patient"
            value={patientId}
            options={patientOptions}
            placeholder="Search patient"
            emptyLabel={clientsLoading ? "Loading patients..." : clientsError ? "Could not load patients" : "No patients found"}
            disabled={clientsLoading || Boolean(clientsError)}
            onChange={(nextPatientId) => {
              setSelectedClient(clients.find((client) => client.patientId === nextPatientId) ?? (selectedClient?.patientId === nextPatientId ? selectedClient : null));
              setSucceeded(false);
              setValue("patientId", nextPatientId, { shouldValidate: true });
            }}
            onSearchChange={setPatientSearch}
          />
          {errors.patientId?.message ? (
            <p className="text-sm text-danger">{errors.patientId.message}</p>
          ) : null}
          {clientsError ? (
            <div className="flex items-center gap-3 text-sm text-danger" role="alert">
              <span>{getGraphQLErrorMessage(clientsError, "Could not load patients.")}</span>
              <Button type="button" size="sm" variant="secondary" onClick={() => void refetchClients()}>Retry</Button>
            </div>
          ) : null}
          {!clientsLoading && !clientsError && clients.length === 0 ? (
            <p className="text-xs text-muted">
              No patients found. Invite patients from the{" "}
              <Link href="/consultant/patients" className="text-primary underline">Clients page</Link>.
            </p>
          ) : null}
        </div>

        {patientId ? (
          <div className="space-y-1 rounded-xl border border-border bg-background px-4 py-3 text-sm sm:col-span-2" aria-live="polite">
            <p className="font-medium text-text">Current effective threshold</p>
            {monitoringQuery.loading && !patientMonitoring ? (
              <p className="text-muted">Loading threshold…</p>
            ) : monitoringQuery.error ? (
              <div className="flex flex-wrap items-center gap-3">
                <p role="alert" className="text-danger">{getGraphQLErrorMessage(monitoringQuery.error, "Could not load this patient’s threshold.")}</p>
                <Button type="button" size="sm" variant="secondary" onClick={() => void monitoringQuery.refetch()}>Retry</Button>
              </div>
            ) : currentThreshold ? (
              <p className="tabular-nums text-muted">{currentThreshold.glucoseLow ?? "No lower limit"} – {currentThreshold.glucoseHigh ?? "No upper limit"} mmol/L · configured for this patient</p>
            ) : (
              <p className="tabular-nums text-muted">3.9 – 10.0 mmol/L · system default</p>
            )}
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="glucose-low">Low threshold (mmol/L)</Label>
          <Input
            id="glucose-low"
            type="number"
            step="0.1"
            min="0.5"
            {...register("glucoseLow", {
              valueAsNumber: true,
              required: "Low threshold is required.",
              min: { value: 0.5, message: "Must be at least 0.5." },
            })}
          />
          {errors.glucoseLow?.message ? (
            <p className="text-sm text-danger">{errors.glucoseLow.message}</p>
          ) : null}
          <p className="text-xs text-muted">Alert fires when glucose drops below this value.</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="glucose-high">High threshold (mmol/L)</Label>
          <Input
            id="glucose-high"
            type="number"
            step="0.1"
            min="0.5"
            {...register("glucoseHigh", {
              valueAsNumber: true,
              required: "High threshold is required.",
              validate: (v) =>
                v > Number(glucoseLow) || "High must be greater than the low threshold.",
            })}
          />
          {errors.glucoseHigh?.message ? (
            <p className="text-sm text-danger">{errors.glucoseHigh.message}</p>
          ) : null}
          <p className="text-xs text-muted">Alert fires when glucose rises above this value.</p>
        </div>

        <div className="sm:col-span-2">
          <Button type="submit" disabled={loading || clientsLoading || !patientId || monitoringQuery.loading || Boolean(monitoringQuery.error)} className="w-full sm:w-auto">
            {loading ? "Saving…" : currentThreshold ? "Save threshold" : "Set threshold"}
          </Button>
        </div>
      </form>
    </div>
  );
}
