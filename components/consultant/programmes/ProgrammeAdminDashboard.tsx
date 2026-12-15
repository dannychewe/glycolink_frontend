"use client";

import { ProgrammesListView } from "./ProgrammeListView";
import { ProgrammeSharedPlansPanel } from "./ProgrammeSharedPlansPanel";
import { ProgrammeProviderOfferSettings } from "@/components/consultant/programmes/ProgrammeProviderOfferSettings";
import { ProgrammePricingPanel } from "@/components/consultant/programmes/ProgrammePricingPanel";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProgrammeEnrolmentActions } from "./ProgrammeEnrolmentActions";
import { useUrlState } from "@/lib/use-url-state";
import { useMutation, useQuery } from "@apollo/client";
import {
  Archive,
  ArrowLeft,
  CalendarRange,
  CheckCircle2,
  Circle,
  ClipboardList,
  Copy,
  Dumbbell,
  Eye,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Save,
  Send,
  Share2,
  RefreshCw,
  Search,
  Trash2,
  Utensils,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { OnboardingStepper } from "@/components/patient/onboarding/OnboardingStepper";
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
  StatTile,
} from "@/components/ui/panel";
import { SearchableSelector } from "@/components/ui/searchable-selector";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/auth-context";
import { getGraphQLErrorMessage } from "@/lib/auth/session";
import { CONSULTANT_CLIENTS_QUERY } from "@/lib/consultant/clients-graphql";
import {
  labelForChoice,
  PROGRAMME_CARE_TEAM_ROLE_OPTIONS,
  PROGRAMME_TYPE_OPTIONS,
} from "@/lib/programmes/choices";
import {
  ACTIVATE_CARE_PROGRAMME_MUTATION,
  ARCHIVE_CARE_PROGRAMME_MUTATION,
  DELETE_CARE_PROGRAMME_MUTATION,
  CARE_PROGRAMME_QUERY,
  CLINIC_PROGRAMME_ENROLMENTS_QUERY,
  CLINIC_PROGRAMME_SCHEDULE_QUERY,
  CREATE_PROGRAMME_PRICE_MUTATION,
  CREATE_PROGRAMME_SHARE_LINK_MUTATION,
  CREATE_CARE_PROGRAMME_MUTATION,
  ENROL_PATIENT_IN_PROGRAMME_MUTATION,
  INVITE_PATIENT_TO_PROGRAMME_MUTATION,
  PAUSE_CARE_PROGRAMME_MUTATION,
  PROGRAMME_SHARE_LINKS_QUERY,
  RESUME_CARE_PROGRAMME_MUTATION,
  UPDATE_DRAFT_CARE_PROGRAMME_MUTATION,
  UPDATE_CARE_PROGRAMME_MUTATION,
  UPDATE_PROGRAMME_CARE_JOURNEY_MUTATION,
  PROGRAMME_COHORTS_QUERY,
  CREATE_PROGRAMME_COHORT_MUTATION,
  UPDATE_PROGRAMME_COHORT_MUTATION,
  OPEN_PROGRAMME_COHORT_MUTATION,
  ACTIVATE_PROGRAMME_COHORT_MUTATION,
  COMPLETE_PROGRAMME_COHORT_MUTATION,
  CANCEL_PROGRAMME_COHORT_MUTATION,
  type CareProgramme,
  type ProgrammeCohort,
  type ProgrammeEnrolment,
  type ProgrammeScheduleItem,
  type ProgrammeShareLink,
} from "@/lib/programmes/graphql";
import { hasProgrammePermission } from "@/lib/programmes/permissions";

type ProgrammeData = {
  careProgramme: CareProgramme | null;
};

type EnrolmentsData = {
  clinicProgrammeEnrolments: ProgrammeEnrolment[];
};

type ClinicScheduleData = {
  clinicProgrammeSchedule: ProgrammeScheduleItem[];
};

type ProgrammePlanTab = "overview" | "general" | "meal" | "exercise" | "patients" | "cohorts" | "journey" | "sharing" | "pricing" | "settings";

type CreateProgrammeData = {
  createCareProgramme?: {
    programme?: {
      id: string;
    };
  };
};

type CreateShareLinkData = {
  createProgrammeShareLink: {
    shareLink: ProgrammeShareLink;
  };
};

type ProgrammeShareLinksData = {
  programmeShareLinks: ProgrammeShareLink[];
};

type ConsultantClientsData = {
  consultantClients: Array<{
    patientId: string;
    patientName?: string | null;
    email?: string | null;
    phone?: string | null;
    diabetesType?: string | null;
  }>;
};

type ProgrammeAdminWorkflow = "overview" | "setup" | "journey" | "details";

type ProgrammeWizardCalendarItem = {
  id: string;
  title: string;
  eventType: string;
  day: string;
  endDay: string;
  description: string;
  anchor: "cohort_start" | "patient_enrolment";
};

const programmeCalendarEventOptions = [
  { value: "measurement_task", label: "Measurement task" },
  { value: "consultant_review", label: "Consultant review" },
  { value: "video_consultation", label: "Video consultation" },
  { value: "medication_check", label: "Medication check" },
  { value: "lab_reminder", label: "Lab reminder" },
  { value: "education", label: "Education" },
  { value: "care_team_check_in", label: "Care team check-in" },
  { value: "payment_renewal", label: "Payment renewal" },
  { value: "programme_review", label: "Programme review" },
];

const programmeBillingModelOptions = [
  { value: "one_time", label: "Once-off" },
  { value: "monthly", label: "Monthly" },
  { value: "fixed_period", label: "Fixed period" },
];

const programmePlanTabs: Array<{ key: ProgrammePlanTab; label: string }> = [
  { key: "overview", label: "Overview" },
  { key: "general", label: "Care Plans" },
  { key: "meal", label: "Meal Plans" },
  { key: "exercise", label: "Exercise Plans" },
  { key: "patients", label: "Patients" },
  { key: "cohorts", label: "Cohorts" },
  { key: "journey", label: "Care Journey" },
  { key: "sharing", label: "Sharing" },
  { key: "pricing", label: "Pricing" },
  { key: "settings", label: "Settings" },
];

function calendarEventLabel(value: string) {
  return programmeCalendarEventOptions.find((option) => option.value === value)?.label ?? titleCase(value);
}

const defaultProgrammeCalendarItems: ProgrammeWizardCalendarItem[] = [
  { id: "milestone-1", title: "", eventType: "consultant_review", day: "1", endDay: "", description: "", anchor: "patient_enrolment" },
];

const emptyProgrammeForm = {
  name: "",
  code: "",
  programmeType: "diabetes",
  description: "",
  patientOffer: "",
  whoItIsFor: "",
  whatHappensNext: "",
  defaultDurationDays: "180",
  defaultMonitoringCadenceDays: "1",
  startsAt: new Date().toISOString().slice(0, 10),
  endsAt: calculateProgrammeEndDate(new Date().toISOString().slice(0, 10), "180"),
  enrolmentOpen: true,
  calendarItems: defaultProgrammeCalendarItems,
  priceName: "",
  priceAmount: "",
  priceCurrency: "ZMW",
  billingModel: "monthly",
  billingInterval: "month",
  includedServiceSummary: "",
};

function titleCase(value: string | null | undefined) {
  if (!value) return "Unknown";
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function statusVariant(value: string | null | undefined) {
  const normalized = (value ?? "").toUpperCase();
  if (normalized === "ACTIVE") return "success" as const;
  if (normalized === "DRAFT" || normalized === "INVITED" || normalized === "PENDING_BASELINE") return "warning" as const;
  if (normalized === "PAUSED") return "primary" as const;
  if (normalized === "ARCHIVED" || normalized === "WITHDRAWN") return "danger" as const;
  return "secondary" as const;
}

function mapError(error: unknown) {
  return getGraphQLErrorMessage(error, "We couldn’t complete that programme request. Please try again.");
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-ZM", { month: "short", day: "numeric", year: "numeric" });
}

function formatDateRange(start: string | null | undefined, end: string | null | undefined) {
  const startLabel = formatDate(start);
  if (!end || end === start) return startLabel;
  return `${startLabel} - ${formatDate(end)}`;
}

function calculateProgrammeEndDate(startDate: string, durationDays: string) {
  const duration = Number(durationDays);
  if (!startDate || !Number.isFinite(duration) || duration < 1) return "";
  const date = new Date(`${startDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  date.setDate(date.getDate() + duration - 1);
  return date.toISOString().slice(0, 10);
}

function programmeCodeFromName(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function parseProgrammeSettings(value: string | null | undefined) {
  try {
    const parsed = JSON.parse(value || "{}") as {
      [key: string]: unknown;
      patientOffer?: string;
      whoItIsFor?: string;
      whatHappensNext?: string;
      careJourneyTemplate?: { items?: unknown };
    };
    return parsed;
  } catch {
    return {};
  }
}

function calendarItemsFromSettings(value: unknown): ProgrammeWizardCalendarItem[] {
  const items = value && typeof value === "object" && "items" in value ? (value as { items?: unknown }).items : value;
  if (!Array.isArray(items)) return defaultProgrammeCalendarItems;
  const parsed = items
    .map((item, index) => {
      if (!item || typeof item !== "object") return null;
      const raw = item as Record<string, unknown>;
      const title = String(raw.title ?? raw.label ?? "").trim();
      if (!title) return null;
      return {
        id: `programme-calendar-${index}-${title}`,
        title,
        eventType: String(raw.eventType ?? raw.event_type ?? "care_team_check_in"),
        day: String(raw.day ?? raw.dayNumber ?? index + 1),
        endDay: String(raw.endDay ?? raw.end_day ?? ""),
        description: String(raw.description ?? raw.detail ?? ""),
        anchor: raw.anchor === "cohort_start" || raw.timingAnchor === "cohort_start" ? "cohort_start" : "patient_enrolment",
      };
    })
    .filter((item): item is ProgrammeWizardCalendarItem => Boolean(item));
  return parsed.length ? parsed : defaultProgrammeCalendarItems;
}

function readinessItems(enrolment: ProgrammeEnrolment | null) {
  if (!enrolment) return [];
  return [
    {
      label: "Baseline assessment",
      ready: enrolment.baselineCompleted,
      detail: enrolment.baselineCompletedAt ? `Completed ${formatDate(enrolment.baselineCompletedAt)}` : "Waiting for baseline completion",
    },
    {
      label: "Care plan",
      ready: enrolment.carePlanReady,
      detail: enrolment.carePlanReadyAt ? `Ready ${formatDate(enrolment.carePlanReadyAt)}` : "Create and activate a care plan",
    },
    {
      label: "Lead clinician",
      ready: Boolean(enrolment.leadProvider),
      detail: enrolment.leadProvider?.displayName ?? "Assign a lead doctor or care coordinator",
    },
    {
      label: "Care team",
      ready: enrolment.careTeamAssignments.some((assignment) => assignment.active),
      detail: `${enrolment.careTeamAssignments.filter((assignment) => assignment.active).length} active assignment(s)`,
    },
  ];
}

function programmePayload(form: typeof emptyProgrammeForm, existingSettingsJson?: string | null) {
  const existingSettings = parseProgrammeSettings(existingSettingsJson);
  return {
    name: form.name,
    code: form.code || programmeCodeFromName(form.name),
    description: form.description || undefined,
    programmeType: form.programmeType,
    defaultDurationDays: Number(form.defaultDurationDays) || undefined,
    defaultMonitoringCadenceDays: Number(form.defaultMonitoringCadenceDays) || 1,
    settingsJson: JSON.stringify({
      ...existingSettings,
      condition: "diabetes",
      continuityCare: true,
      patientOffer: form.patientOffer,
      whoItIsFor: form.whoItIsFor,
      whatHappensNext: form.whatHappensNext,
      careJourneyTemplate: {
        items: form.calendarItems
          .filter((item) => item.title.trim() && Number(item.day) > 0)
          .map((item) => ({
            title: item.title.trim(),
            eventType: item.eventType,
            day: Number(item.day),
            endDay: Number(item.endDay) > 0 ? Number(item.endDay) : undefined,
            description: item.description.trim() || undefined,
            anchor: item.anchor,
          })),
      },
    }),
    enrolmentOpen: form.enrolmentOpen,
    startsAt: form.startsAt || undefined,
    endsAt: form.endsAt || undefined,
  };
}

function ProgrammeSetupForm({
  programmeId,
}: {
  programmeId?: string;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const canManageProgrammes = hasProgrammePermission(user, "programme.manage");
  const [step, setStep] = useState(0);
  const [dirty, setDirty] = useState(false);

  const editQuery = useQuery<ProgrammeData>(CARE_PROGRAMME_QUERY, {
    variables: { id: programmeId! },
    skip: !programmeId,
    fetchPolicy: "cache-and-network",
  });
  const selectedProgramme = editQuery.data?.careProgramme ?? null;

  const [form, setForm] = useState(emptyProgrammeForm);

  useEffect(() => {
    if (selectedProgramme) {
      const settings = parseProgrammeSettings(selectedProgramme.settingsJson);
      setForm({
        name: selectedProgramme.name,
        code: selectedProgramme.code,
        programmeType: selectedProgramme.programmeType,
        description: selectedProgramme.description ?? "",
        patientOffer: settings.patientOffer ?? emptyProgrammeForm.patientOffer,
        whoItIsFor: settings.whoItIsFor ?? emptyProgrammeForm.whoItIsFor,
        whatHappensNext: settings.whatHappensNext ?? emptyProgrammeForm.whatHappensNext,
        defaultDurationDays: String(selectedProgramme.defaultDurationDays ?? 180),
        defaultMonitoringCadenceDays: String(selectedProgramme.defaultMonitoringCadenceDays ?? 1),
        startsAt: selectedProgramme.startsAt ?? "",
        endsAt:
          selectedProgramme.endsAt ??
          calculateProgrammeEndDate(
            selectedProgramme.startsAt ?? "",
            String(selectedProgramme.defaultDurationDays ?? 180),
          ),
        enrolmentOpen: selectedProgramme.enrolmentOpen,
        calendarItems: calendarItemsFromSettings(settings.careJourneyTemplate),
        priceName: emptyProgrammeForm.priceName,
        priceAmount: emptyProgrammeForm.priceAmount,
        priceCurrency: emptyProgrammeForm.priceCurrency,
        billingModel: emptyProgrammeForm.billingModel,
        billingInterval: emptyProgrammeForm.billingInterval,
        includedServiceSummary: emptyProgrammeForm.includedServiceSummary,
      });
    }
  }, [selectedProgramme]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const [error, setError] = useState<string | null>(null);
  const [createdProgrammeId, setCreatedProgrammeId] = useState<string | null>(null);
  const [createProgramme, createState] = useMutation<CreateProgrammeData>(
    CREATE_CARE_PROGRAMME_MUTATION,
  );
  const [updateProgramme, updateState] = useMutation(UPDATE_DRAFT_CARE_PROGRAMME_MUTATION);
  const [updateExistingProgramme, updateExistingState] = useMutation(UPDATE_CARE_PROGRAMME_MUTATION);
  const [createPrice, createPriceState] = useMutation(CREATE_PROGRAMME_PRICE_MUTATION);
  const saving = createState.loading || updateState.loading || updateExistingState.loading || createPriceState.loading;
  const canSubmitProgramme =
    canManageProgrammes &&
    !createdProgrammeId &&
    !saving &&
    Boolean(form.name.trim()) &&
    Number(form.defaultDurationDays) > 0 &&
    (Boolean(form.startsAt) || Boolean(selectedProgramme)) &&
    (Boolean(selectedProgramme) || Boolean(form.endsAt));
  function updateTiming(
    updates: Partial<Pick<typeof emptyProgrammeForm, "defaultDurationDays" | "startsAt">>,
  ) {
    setForm((current) => {
      const next = { ...current, ...updates };
      const calculatedEnd = calculateProgrammeEndDate(next.startsAt, next.defaultDurationDays);
      return { ...next, endsAt: calculatedEnd };
    });
  }

  function updateCalendarItem(id: string, updates: Partial<ProgrammeWizardCalendarItem>) {
    setForm((current) => ({
      ...current,
      calendarItems: current.calendarItems.map((item) =>
        item.id === id ? { ...item, ...updates } : item,
      ),
    }));
  }

  function addCalendarItem() {
    const nextDay = form.calendarItems.reduce((max, item) => {
      const d = Number(item.day) || 0;
      const e = Number(item.endDay) || d;
      return Math.max(max, d, e);
    }, 0) + 1;
    setForm((current) => ({
      ...current,
      calendarItems: [
        ...current.calendarItems,
        {
          id: `programme-step-${Date.now()}`,
          title: "",
          eventType: "consultant_review",
          day: String(nextDay),
          endDay: "",
          description: "",
          anchor: "patient_enrolment",
        },
      ],
    }));
  }

  function removeCalendarItem(id: string) {
    setForm((current) => ({
      ...current,
      calendarItems: current.calendarItems.filter((item) => item.id !== id),
    }));
  }

  const steps = ["Programme", "Schedule", "Patient offer", "Care journey", "Pricing", "Review"];
  const stepDescriptions = [
    "Name your programme and choose its type. Programmes are owned by Naje Health.",
    "Set how long the programme runs and how often patients should log readings.",
    "Write what patients will see when they find or are invited to this programme.",
    "Build the dated milestones patients follow — reviews, tasks, and check-ins.",
    "Set the price patients or sponsors pay to join this programme.",
    "Check everything looks right before creating your programme.",
  ];

  function canContinue() {
    return !continueBlockedReason();
  }

  function continueBlockedReason(): string | null {
    if (step === 0) {
      if (!form.name.trim()) return "Give your programme a name.";
      if (!form.programmeType) return "Choose a programme type.";
      return null;
    }
    if (step === 1) {
      if (!(Number(form.defaultDurationDays) > 0)) return "Programme length must be at least 1 day.";
      if (selectedProgramme && !form.startsAt && !form.endsAt) {
        if (!(Number(form.defaultMonitoringCadenceDays) > 0)) return "Reading frequency must be at least 1 day.";
        return null;
      }
      if (!form.startsAt) return "Choose a start date.";
      if (!form.endsAt) return "End date could not be calculated — check the start date and length.";
      if (!(Number(form.defaultMonitoringCadenceDays) > 0))
        return "Reading frequency must be at least 1 day.";
      return null;
    }
    if (step === 2) {
      if (!selectedProgramme && !form.patientOffer.trim()) return "Describe what this programme is for patients.";
      if (!selectedProgramme && !form.whoItIsFor.trim()) return "Describe who this programme is for.";
      if (!selectedProgramme && !form.whatHappensNext.trim()) return "Explain what happens after a patient joins.";
      return null;
    }
    if (step === 3) {
      if (selectedProgramme && !form.calendarItems.some((item) => item.title.trim())) return null;
      return form.calendarItems.some((item) => item.title.trim() && Number(item.day) > 0)
        ? null
        : "Add at least one milestone with a title and day number.";
    }
    if (step === 4) {
      if (selectedProgramme) return null;
      if (!form.priceName.trim()) return "Give this price tier a name.";
      if (!(Number(form.priceAmount) > 0)) return "Enter an amount greater than 0.";
      return null;
    }
    return canSubmitProgramme
      ? null
      : "Complete the required fields before creating this programme.";
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isReviewStep) {
      goNext();
      return;
    }
    setError(null);
    if (!form.startsAt || !form.endsAt || Number(form.defaultDurationDays) <= 0) {
      if (!selectedProgramme || form.startsAt || form.endsAt || Number(form.defaultDurationDays) <= 0) {
        setError("Programme duration, start date, and end date are required.");
        return;
      }
    }
    if (selectedProgramme) {
      const variables = {
        programmeId: selectedProgramme.id,
        data: programmePayload(form, selectedProgramme.settingsJson),
      };
      try {
        if (selectedProgramme.status === "DRAFT") await updateProgramme({ variables });
        else await updateExistingProgramme({ variables });
        setDirty(false);
        router.push(`/consultant/programmes/${selectedProgramme.id}`);
      } catch (err) {
        setError(mapError(err));
      }
      return;
    }
    try {
      const response = await createProgramme({ variables: { data: programmePayload(form) } });
      const createdId = response.data?.createCareProgramme?.programme?.id;
      if (!createdId) throw new Error("The programme was created without a returned ID. Refresh the programme list before trying again.");
      if (createdId && Number(form.priceAmount) > 0) {
        try {
          await createPrice({
            variables: {
              programmeId: createdId,
              data: {
                name: form.priceName,
                currency: form.priceCurrency,
                amount: form.priceAmount,
                billingModel: form.billingModel,
                billingInterval: form.billingInterval || undefined,
                includedServiceSummary: form.includedServiceSummary,
                approved: true,
              },
            },
          });
        } catch (priceError) {
          setCreatedProgrammeId(createdId);
          setDirty(false);
          setError(`The programme was created, but its initial price could not be saved. Open Pricing to add it. ${mapError(priceError)}`);
          return;
        }
      }
      setDirty(false);
      router.push(createdId ? `/consultant/programmes/${createdId}` : "/consultant/programmes");
    } catch (err) {
      setError(mapError(err));
    }
  }

  const isFirstStep = step === 0;
  const isReviewStep = step === steps.length - 1;
  const blockedReason = continueBlockedReason();
  const stepContinueAllowed = !blockedReason;
  const sortedCalendarPreview = [...form.calendarItems]
    .filter((item) => item.title.trim() && Number(item.day) > 0)
    .sort((a, b) => Number(a.day) - Number(b.day));
  const billingModelLabel =
    programmeBillingModelOptions.find((option) => option.value === form.billingModel)?.label ??
    form.billingModel;

  function goNext() {
    if (!canContinue()) return;
    setStep((current) => Math.min(current + 1, steps.length - 1));
  }

  function goBack() {
    setStep((current) => Math.max(current - 1, 0));
  }

  if (programmeId && editQuery.loading && !selectedProgramme) {
    return (
      <Panel>
        <PanelBody>
          <p className="py-8 text-center text-sm text-muted">Loading programme…</p>
        </PanelBody>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            if (dirty && !window.confirm("You have unsaved changes. Leave anyway?")) return;
            router.push(
              selectedProgramme
                ? `/consultant/programmes/${selectedProgramme.id}`
                : "/consultant/programmes",
            );
          }}
        >
          <ArrowLeft className="size-4" />
          Back
        </Button>
        <h2 className="min-w-0 break-words text-lg font-semibold leading-snug text-ink">
          {selectedProgramme ? `Edit: ${selectedProgramme.name}` : "New care programme"}
        </h2>
      </div>

      <Panel>
        <PanelBody className="space-y-5">
        {error ? (
          <p className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        {createdProgrammeId ? (
          <Button type="button" size="sm" href={`/consultant/programmes/${createdProgrammeId}?tab=pricing`}>
            Open programme pricing
          </Button>
        ) : null}
        <OnboardingStepper steps={steps} currentStep={step} />
        <form onSubmit={(event) => void handleSubmit(event)} onChange={() => { if (!dirty) setDirty(true); }} className="space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Step {step + 1} of {steps.length}
            </p>
            <h3 className="text-lg font-semibold text-text">{steps[step]}</h3>
            <p className="text-sm text-muted">{stepDescriptions[step]}</p>
          </div>

          {step === 0 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="programme-name">Programme name</Label>
                <Input
                  id="programme-name"
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, name: event.target.value }))
                  }
                  placeholder="e.g. Diabetes continuity programme"
                />
                {form.name.trim() ? (
                  <p className="text-xs text-muted">
                    Code: <span className="font-mono text-text">{form.code || programmeCodeFromName(form.name)}</span>
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="programme-type">Programme type</Label>
                <Select
                  id="programme-type"
                  value={form.programmeType}
                  options={PROGRAMME_TYPE_OPTIONS}
                  disabled={!canManageProgrammes}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, programmeType: event.target.value }))
                  }
                />
              </div>
              <p className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-muted">
                This programme will be owned and managed by Naje Health.
              </p>
              <div className="flex flex-col gap-1.5 self-end pb-2">
                <label className="flex items-center gap-2 text-sm text-text">
                  <input
                    type="checkbox"
                    checked={form.enrolmentOpen}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, enrolmentOpen: event.target.checked }))
                    }
                  />
                  Open enrolment
                </label>
                <p className="pl-6 text-xs text-muted">
                  When on, patients can find and join this programme themselves. When off, only staff can enrol patients.
                </p>
              </div>
              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="programme-description">Internal description</Label>
                <Textarea
                  id="programme-description"
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, description: event.target.value }))
                  }
                  placeholder="Notes for your care team — patients won't see this"
                />
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="programme-duration">Programme length (days)</Label>
                <Input
                  id="programme-duration"
                  type="number"
                  min={1}
                  value={form.defaultDurationDays}
                  required
                  onChange={(event) => updateTiming({ defaultDurationDays: event.target.value })}
                  placeholder="e.g. 180"
                />
                <p className="text-xs text-muted">
                  How many days each patient stays on the programme.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="programme-cadence">Reading frequency (days)</Label>
                <Input
                  id="programme-cadence"
                  type="number"
                  min={1}
                  value={form.defaultMonitoringCadenceDays}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      defaultMonitoringCadenceDays: event.target.value,
                    }))
                  }
                  placeholder="e.g. 1"
                />
                <p className="text-xs text-muted">
                  How often patients are expected to log a reading. 1 = daily.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="programme-start">Start date</Label>
                <Input
                  id="programme-start"
                  type="date"
                  value={form.startsAt}
                  required
                  onChange={(event) => updateTiming({ startsAt: event.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="programme-end">End date</Label>
                <Input
                  id="programme-end"
                  type="date"
                  value={form.endsAt}
                  required
                  readOnly
                  className="bg-muted/10 text-muted"
                />
                <p className="text-xs text-muted">
                  Auto-calculated: start date + {form.defaultDurationDays || "…"} days.
                </p>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="programme-patient-offer">What is this programme?</Label>
                <Textarea
                  id="programme-patient-offer"
                  value={form.patientOffer}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, patientOffer: event.target.value }))
                  }
                  placeholder="e.g. A structured diabetes support programme with monitoring, care-team follow-up, and consultant reviews."
                />
                <p className="text-xs text-muted">
                  Patients see this when they find or are invited to the programme.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="programme-who-for">Who is it for?</Label>
                <Textarea
                  id="programme-who-for"
                  value={form.whoItIsFor}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, whoItIsFor: event.target.value }))
                  }
                  placeholder="e.g. Adults living with diabetes who need regular follow-up, glucose review, and clearer next steps."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="programme-what-next">What happens after joining?</Label>
                <Textarea
                  id="programme-what-next"
                  value={form.whatHappensNext}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, whatHappensNext: event.target.value }))
                  }
                  placeholder="e.g. The patient meets the care team, follows a dated care journey, logs readings, and books reviews when needed."
                />
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-background px-3 py-2">
                <p className="text-sm text-text">
                  Each milestone appears on the patient&apos;s care journey timeline. They run from day 1 to day {form.defaultDurationDays || "…"} of the programme.
                </p>
                <p className="mt-1 text-xs text-muted">
                  You can always add, remove, or reschedule milestones after the programme is created.
                </p>
              </div>
              <div className="space-y-3">
                {form.calendarItems.map((item, index) => {
                  const durationDays = Number(form.defaultDurationDays);
                  const lastDay = Number(item.endDay) > 0 ? Number(item.endDay) : Number(item.day);
                  const beyondDuration = durationDays > 0 && lastDay > durationDays;
                  return (
                    <div
                      key={item.id}
                      className="space-y-3 rounded-xl border border-border bg-background p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                          Milestone {index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeCalendarItem(item.id)}
                          className="text-muted transition hover:text-danger"
                          aria-label="Remove milestone"
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                      <div className="grid gap-3 lg:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor={`calendar-title-${item.id}`}>Title</Label>
                          <Input
                            id={`calendar-title-${item.id}`}
                            value={item.title}
                            onChange={(event) =>
                              updateCalendarItem(item.id, { title: event.target.value })
                            }
                            placeholder="e.g. First glucose trend review"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor={`calendar-type-${item.id}`}>Type</Label>
                          <Select
                            id={`calendar-type-${item.id}`}
                            value={item.eventType}
                            options={programmeCalendarEventOptions}
                            onChange={(event) =>
                              updateCalendarItem(item.id, { eventType: event.target.value })
                            }
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor={`calendar-anchor-${item.id}`}>Timing starts from</Label>
                          <Select
                            id={`calendar-anchor-${item.id}`}
                            value={item.anchor}
                            options={[
                              { value: "patient_enrolment", label: "Patient enrolment" },
                              { value: "cohort_start", label: "Cohort start" },
                            ]}
                            onChange={(event) => updateCalendarItem(item.id, { anchor: event.target.value as ProgrammeWizardCalendarItem["anchor"] })}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor={`calendar-day-${item.id}`}>Start day</Label>
                          <Input
                            id={`calendar-day-${item.id}`}
                            type="number"
                            min={1}
                            value={item.day}
                            onChange={(event) =>
                              updateCalendarItem(item.id, { day: event.target.value })
                            }
                            placeholder="e.g. 1"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor={`calendar-endday-${item.id}`}>
                            End day <span className="font-normal text-muted">(optional)</span>
                          </Label>
                          <Input
                            id={`calendar-endday-${item.id}`}
                            type="number"
                            min={1}
                            value={item.endDay}
                            onChange={(event) =>
                              updateCalendarItem(item.id, { endDay: event.target.value })
                            }
                            placeholder="Single day if blank"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor={`calendar-desc-${item.id}`}>Description</Label>
                        <Textarea
                          id={`calendar-desc-${item.id}`}
                          value={item.description}
                          onChange={(event) =>
                            updateCalendarItem(item.id, { description: event.target.value })
                          }
                          placeholder="What the patient or care team should do on this day"
                        />
                      </div>
                      {beyondDuration ? (
                        <p className="text-xs text-warning">
                          This falls after the programme ends on day {durationDays}. Extend the
                          duration or move this milestone earlier.
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={addCalendarItem}
                className="gap-1.5"
              >
                <Plus className="size-4" />
                Add milestone
              </Button>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-4">
              {selectedProgramme ? (
                <p className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-muted">
                  Pricing is set when a programme is first created. Manage pricing for existing
                  programmes from{" "}
                  <a
                    href="/consultant/billing/prices"
                    className="font-medium text-primary underline underline-offset-2"
                  >
                    Billing &rsaquo; Prices
                  </a>
                  .
                </p>
              ) : null}
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="programme-price-name">Price tier name</Label>
                  <Input
                    id="programme-price-name"
                    value={form.priceName}
                    disabled={Boolean(selectedProgramme)}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, priceName: event.target.value }))
                    }
                    placeholder="e.g. Diabetes continuity package"
                  />
                  <p className="text-xs text-muted">
                    The name patients see on their invoice.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="programme-price-amount">Amount (ZMW)</Label>
                  <Input
                    id="programme-price-amount"
                    type="number"
                    min={0}
                    value={form.priceAmount}
                    disabled={Boolean(selectedProgramme)}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, priceAmount: event.target.value }))
                    }
                    placeholder="e.g. 150"
                  />
                  <p className="text-xs text-muted">Amount in Zambian Kwacha.</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="programme-billing-model">How patients pay</Label>
                  <Select
                    id="programme-billing-model"
                    value={form.billingModel}
                    options={programmeBillingModelOptions}
                    disabled={Boolean(selectedProgramme)}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        billingModel: event.target.value,
                        billingInterval: event.target.value === "monthly" ? "month" : "",
                      }))
                    }
                  />
                </div>
                {form.billingModel === "fixed_period" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="programme-billing-interval">Billing interval</Label>
                    <Input
                      id="programme-billing-interval"
                      value={form.billingInterval}
                      disabled={Boolean(selectedProgramme)}
                      placeholder="e.g. programme"
                      onChange={(event) =>
                        setForm((current) => ({ ...current, billingInterval: event.target.value }))
                      }
                    />
                  </div>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="programme-included-services">What&apos;s included</Label>
                <Textarea
                  id="programme-included-services"
                  value={form.includedServiceSummary}
                  disabled={Boolean(selectedProgramme)}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      includedServiceSummary: event.target.value,
                    }))
                  }
                  placeholder="e.g. Care journey calendar, glucose monitoring review, care-team follow-up, and consultant booking."
                />
              </div>
              <p className="text-xs text-muted">
                Cash and off-platform payments can be recorded after the programme is created.
              </p>
            </div>
          ) : null}

          {step === 5 ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Programme
                </p>
                <p className="mt-1 text-sm font-semibold text-text">
                  {form.name || "Untitled programme"}
                </p>
                <p className="text-sm text-muted">
                  {labelForChoice(PROGRAMME_TYPE_OPTIONS, form.programmeType)} &middot; Naje Health &middot;{" "}
                  {form.enrolmentOpen ? "Open enrolment" : "Staff-only enrolment"}
                </p>
                {form.description ? (
                  <p className="mt-2 text-xs text-muted italic">{form.description}</p>
                ) : null}
              </div>

              <div className="rounded-xl border border-border bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Schedule
                </p>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text">
                  <span>{form.defaultDurationDays} days</span>
                  <span className="text-muted">&middot;</span>
                  <span>{formatDateRange(form.startsAt, form.endsAt)}</span>
                  <span className="text-muted">&middot;</span>
                  <span>readings every {form.defaultMonitoringCadenceDays === "1" ? "day" : `${form.defaultMonitoringCadenceDays} days`}</span>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  What patients see
                </p>
                <p className="text-sm text-text">{form.patientOffer || <span className="italic text-muted">Not set</span>}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-muted">Who it&apos;s for</p>
                    <p className="text-sm text-text">{form.whoItIsFor || <span className="italic text-muted">Not set</span>}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted">After joining</p>
                    <p className="text-sm text-text">{form.whatHappensNext || <span className="italic text-muted">Not set</span>}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Care journey ({sortedCalendarPreview.length} milestone{sortedCalendarPreview.length !== 1 ? "s" : ""})
                </p>
                {sortedCalendarPreview.length ? (
                  <div className="mt-3 space-y-0">
                    {sortedCalendarPreview.map((item, idx) => (
                      <div key={item.id} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                            {item.day}
                          </div>
                          {idx < sortedCalendarPreview.length - 1 ? (
                            <div className="w-px grow bg-border" />
                          ) : null}
                        </div>
                        <div className="pb-4">
                          <p className="text-sm font-medium text-text">
                            {item.title}
                            {item.endDay ? <span className="text-muted"> (days {item.day}–{item.endDay})</span> : null}
                          </p>
                          <p className="text-xs text-muted">{calendarEventLabel(item.eventType)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-muted">No milestones added.</p>
                )}
              </div>

              {!selectedProgramme ? (
                <div className="rounded-xl border border-border bg-background p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Pricing
                  </p>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text">
                    <span>{form.priceName || "Unnamed tier"}</span>
                    <span className="text-muted">&middot;</span>
                    <span className="font-semibold">{form.priceCurrency} {form.priceAmount}</span>
                    <span className="text-muted">&middot;</span>
                    <span>{billingModelLabel}</span>
                  </div>
                  {form.includedServiceSummary ? (
                    <p className="mt-2 text-xs text-muted">{form.includedServiceSummary}</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-2 border-t border-border pt-4">
            {blockedReason ? (
              <p className="text-xs text-danger">{blockedReason}</p>
            ) : null}
            <div className="flex items-center justify-between gap-3">
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={goBack}
                  disabled={isFirstStep}
                >
                  Back
                </Button>
                <Button href="/consultant/programmes" type="button" size="sm" variant="ghost">
                  Cancel
                </Button>
              </div>
              {isReviewStep ? (
                <Button type="submit" size="sm" disabled={!canSubmitProgramme || saving}>
                  {saving ? (
                    "Saving..."
                  ) : (
                    <>
                      <CheckCircle2 className="size-4" />
                      {selectedProgramme?.status === "DRAFT"
                        ? "Update draft"
                        : "Create programme"}
                    </>
                  )}
                </Button>
              ) : (
                <Button type="button" size="sm" onClick={goNext} disabled={!stepContinueAllowed}>
                  Next
                </Button>
              )}
            </div>
          </div>
        </form>
      </PanelBody>
      </Panel>
    </div>
  );
}

function EnrolmentForm({ programme, onDone }: { programme: CareProgramme; onDone: () => void }) {
  const { user } = useAuth();
  const canEnrolPatients = hasProgrammePermission(user, "programme.enrol");
  const [patientId, setPatientId] = useState("");
  const [mode, setMode] = useState<"existing" | "invite">("existing");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [invitePhone, setInvitePhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const patientsQuery = useQuery<ConsultantClientsData>(CONSULTANT_CLIENTS_QUERY, {
    variables: { limit: 50 },
    fetchPolicy: "cache-and-network",
  });
  const [enrolPatient, enrolState] = useMutation(ENROL_PATIENT_IN_PROGRAMME_MUTATION);
  const [invitePatient, inviteState] = useMutation(INVITE_PATIENT_TO_PROGRAMME_MUTATION);
  const saving = enrolState.loading || inviteState.loading;
  const patientOptions = useMemo(
    () =>
      (patientsQuery.data?.consultantClients ?? []).map((patient) => ({
        value: patient.patientId,
        label: patient.patientName || patient.email || "Patient",
        description: [patient.email, patient.phone].filter(Boolean).join(" | "),
        badge: titleCase(patient.diabetesType),
      })),
    [patientsQuery.data?.consultantClients],
  );

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      onDone();
    } catch (err) {
      setError(mapError(err));
    }
  }

  function handleEnrol(event: FormEvent) {
    event.preventDefault();
    if (!patientId.trim()) return;
    void run(() =>
      enrolPatient({
        variables: {
          programmeId: programme.id,
          patientId: patientId.trim(),
          data: {
            monitoringCadenceOverrideDays: programme.defaultMonitoringCadenceDays || undefined,
          },
        },
      }),
    );
  }

  function handleInvite(event: FormEvent) {
    event.preventDefault();
    if (!inviteEmail.trim()) return;
    void run(() =>
      invitePatient({
        variables: {
          programmeId: programme.id,
          email: inviteEmail.trim(),
          fullName: inviteName.trim() || undefined,
          phone: invitePhone.trim() || undefined,
          note: `Invited to ${programme.name}.`,
        },
      }),
    );
  }

  return (
    <div className="space-y-5">
      {error ? (
        <p className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div
        className="flex gap-2 border-b border-border pb-3"
        role="group"
        aria-label="Enrolment method"
      >
        <Button
          type="button"
          size="sm"
          variant={mode === "existing" ? "primary" : "secondary"}
          aria-pressed={mode === "existing"}
          disabled={saving}
          onClick={() => {
            setError(null);
            setMode("existing");
          }}
        >
          Existing patient
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mode === "invite" ? "primary" : "secondary"}
          aria-pressed={mode === "invite"}
          disabled={saving}
          onClick={() => {
            setError(null);
            setMode("invite");
          }}
        >
          Invite patient
        </Button>
      </div>
      {mode === "existing" ? (
        <form onSubmit={handleEnrol} className="space-y-3">
          <SearchableSelector
            id="existing-patient"
            label="Existing patient"
            value={patientId}
            options={patientOptions}
            placeholder="Search patient roster"
            emptyLabel={patientsQuery.loading ? "Loading patients..." : "No patients found"}
            disabled={!canEnrolPatients}
            onChange={setPatientId}
          />
          <Button
            type="submit"
            size="sm"
            disabled={!canEnrolPatients || saving || !patientId.trim()}
          >
            Enrol patient
          </Button>
        </form>
      ) : (
        <form onSubmit={handleInvite} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
              placeholder="Patient email"
              type="email"
            />
            <Input
              value={inviteName}
              onChange={(event) => setInviteName(event.target.value)}
              placeholder="Full name"
            />
            <Input
              value={invitePhone}
              onChange={(event) => setInvitePhone(event.target.value)}
              placeholder="Mobile money phone"
            />
          </div>
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={!canEnrolPatients || saving || !inviteEmail.trim()}
          >
            <Send className="size-4" />
            Invite patient
          </Button>
        </form>
      )}
    </div>
  );
}

type UpdateJourneyData = {
  updateProgrammeCareJourney: { programme: CareProgramme };
};

function ProgrammeJourneyEditor({ programmeId }: { programmeId: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const canManage = hasProgrammePermission(user, "programme.manage");
  const query = useQuery<ProgrammeData>(CARE_PROGRAMME_QUERY, {
    variables: { id: programmeId },
    fetchPolicy: "cache-and-network",
  });
  const programme = query.data?.careProgramme ?? null;
  const [items, setItems] = useState<ProgrammeWizardCalendarItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [updateJourney, updateState] = useMutation<UpdateJourneyData>(UPDATE_PROGRAMME_CARE_JOURNEY_MUTATION);

  useEffect(() => {
    if (!programme) return;
    const settings = parseProgrammeSettings(programme.settingsJson);
    setItems(calendarItemsFromSettings(settings.careJourneyTemplate).filter((item) => item.title.trim()));
  }, [programme]);

  function updateItem(id: string, changes: Partial<ProgrammeWizardCalendarItem>) {
    setSaved(false);
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...changes } : item));
  }

  function addItem() {
    setSaved(false);
    setItems((current) => [...current, {
      id: `journey-item-${Date.now()}`,
      title: "",
      eventType: "consultant_review",
      day: "1",
      endDay: "",
      description: "",
      anchor: "patient_enrolment",
    }]);
  }

  async function save() {
    setError(null);
    const completeItems = items.filter((item) => item.title.trim());
    if (completeItems.some((item) => !Number.isInteger(Number(item.day)) || Number(item.day) < 1 || (item.endDay && Number(item.endDay) < Number(item.day)))) {
      setError("Enter a valid start day and an end day that is not before it.");
      return;
    }
    try {
      await updateJourney({
        variables: {
          programmeId,
          items: completeItems.map((item) => ({
            title: item.title.trim(),
            eventType: item.eventType,
            day: Number(item.day),
            endDay: item.endDay ? Number(item.endDay) : null,
            description: item.description.trim() || null,
            anchor: item.anchor,
          })),
        },
      });
      setSaved(true);
      await query.refetch();
    } catch (mutationError) {
      setError(mapError(mutationError));
    }
  }

  if (query.error) return <div className="mx-auto max-w-3xl p-6"><p role="alert" className="text-sm text-danger">{mapError(query.error)}</p><Button type="button" size="sm" variant="secondary" onClick={() => void query.refetch()}>Try again</Button></div>;
  if (!programme) return <div className="mx-auto max-w-3xl p-6 text-sm text-muted">Loading care journey…</div>;

  return (
    <div className="mx-auto min-w-0 max-w-3xl space-y-5 p-4 sm:p-6 [overflow-wrap:anywhere]">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div>
          <Button type="button" size="sm" variant="secondary" onClick={() => router.push(`/consultant/programmes/${programmeId}`)}><ArrowLeft className="size-4" /> Back to programme</Button>
          <h1 className="mt-4 text-2xl font-semibold">Edit care journey</h1>
          <p className="mt-1 text-sm text-muted">{programme.name}</p>
        </div>
        <Button type="button" disabled={!canManage || updateState.loading} onClick={() => void save()}>
          <Save className="size-4" /> {updateState.loading ? "Saving…" : "Save milestones"}
        </Button>
      </div>

      <div className="rounded-lg border border-border bg-background px-4 py-3 text-sm text-muted">
        Cohort-start milestones use the cohort start date. Patient-enrolment milestones use that patient’s programme start date. Saving changes the template for future patient schedules; existing patient schedules are left as they are.
      </div>

      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      {saved ? <p role="status" className="text-sm text-success">Care journey saved. New patient schedules will use these milestones.</p> : null}

      <Panel>
        <PanelHeader>
          <PanelTitle icon={CalendarRange} count={items.length}>Programme milestones</PanelTitle>
          <Button type="button" size="sm" variant="secondary" disabled={!canManage} onClick={addItem}><Plus className="size-4" /> Add milestone</Button>
        </PanelHeader>
        {items.length === 0 ? <PanelEmpty>No milestones yet. Add the first milestone to define this programme’s journey.</PanelEmpty> : (
          <PanelBody className="space-y-4">
            {items.map((item, index) => (
              <section key={item.id} className="space-y-3 rounded-xl border border-border p-4">
                <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">Milestone {index + 1}</h2><Button type="button" size="sm" variant="secondary" disabled={!canManage} aria-label="Remove milestone" onClick={() => { setSaved(false); setItems((current) => current.filter((candidate) => candidate.id !== item.id)); }}><Trash2 className="size-4" /> Remove</Button></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label htmlFor={`journey-title-${item.id}`}>Title</Label><Input id={`journey-title-${item.id}`} value={item.title} disabled={!canManage} onChange={(event) => updateItem(item.id, { title: event.target.value })} placeholder="e.g. Month 1 progress review" /></div>
                  <div className="space-y-1.5"><Label htmlFor={`journey-type-${item.id}`}>Type</Label><Select id={`journey-type-${item.id}`} value={item.eventType} disabled={!canManage} options={programmeCalendarEventOptions} onChange={(event) => updateItem(item.id, { eventType: event.target.value })} /></div>
                  <div className="space-y-1.5"><Label htmlFor={`journey-anchor-${item.id}`}>Timing starts from</Label><Select id={`journey-anchor-${item.id}`} value={item.anchor} disabled={!canManage} options={[{ value: "patient_enrolment", label: "Patient enrolment" }, { value: "cohort_start", label: "Cohort start" }]} onChange={(event) => updateItem(item.id, { anchor: event.target.value as ProgrammeWizardCalendarItem["anchor"] })} /></div>
                  <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label htmlFor={`journey-day-${item.id}`}>Start day</Label><Input id={`journey-day-${item.id}`} type="number" min={1} value={item.day} disabled={!canManage} onChange={(event) => updateItem(item.id, { day: event.target.value })} /></div><div className="space-y-1.5"><Label htmlFor={`journey-end-${item.id}`}>End day (optional)</Label><Input id={`journey-end-${item.id}`} type="number" min={1} value={item.endDay} disabled={!canManage} onChange={(event) => updateItem(item.id, { endDay: event.target.value })} /></div></div>
                </div>
                <div className="space-y-1.5"><Label htmlFor={`journey-description-${item.id}`}>Description</Label><Textarea id={`journey-description-${item.id}`} value={item.description} disabled={!canManage} onChange={(event) => updateItem(item.id, { description: event.target.value })} placeholder="What should happen at this milestone?" /></div>
              </section>
            ))}
          </PanelBody>
        )}
      </Panel>
      <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => router.push(`/consultant/programmes/${programmeId}`)}>Cancel</Button><Button type="button" disabled={!canManage || updateState.loading} onClick={() => void save()}><Save className="size-4" /> {updateState.loading ? "Saving…" : "Save milestones"}</Button></div>
      </div>
  );
}

function ProgrammePlanSummaryPanel({ programme }: { programme: CareProgramme }) {
  const router = useRouter();
  const settings = parseProgrammeSettings(programme.settingsJson);
  const items = settings.careJourneyTemplate
    ? calendarItemsFromSettings(settings.careJourneyTemplate)
        .filter((item) => item.title.trim() && Number(item.day) > 0)
        .sort((a, b) => Number(a.day) - Number(b.day))
    : [];
  return (
    <Panel>
      <PanelHeader>
        <PanelTitle icon={CalendarRange} count={items.length}>
          Programme Milestones
        </PanelTitle>
        <Button type="button" size="sm" variant="secondary" onClick={() => router.push(`/consultant/programmes/${programme.id}/journey`)}>
          <Pencil className="size-4" /> Edit milestones
        </Button>
      </PanelHeader>
      {items.length === 0 ? (
        <PanelEmpty>No programme milestones configured.</PanelEmpty>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((item) => <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-4"><div className="min-w-0"><p className="font-medium">{item.title}</p>{item.description ? <p className="mt-1 break-words text-xs text-muted">{item.description}</p> : null}</div><div className="shrink-0 text-right text-xs text-muted"><p>Day {item.day}{item.endDay ? ` – ${item.endDay}` : ""}</p><p className="mt-1">{calendarEventLabel(item.eventType)} · {item.anchor === "cohort_start" ? "Cohort start" : "Patient enrolment"}</p></div></li>)}
        </ul>
      )}
    </Panel>
  );
}

function ProgrammeShareLinkPanel({ programme }: { programme: CareProgramme }) {
  const { user } = useAuth();
  const canEnrolPatients = hasProgrammePermission(user, "programme.enrol");
  const [shareLink, setShareLink] = useState<ProgrammeShareLink | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const linksQuery = useQuery<ProgrammeShareLinksData>(PROGRAMME_SHARE_LINKS_QUERY, {
    variables: { programmeId: programme.id },
    fetchPolicy: "cache-and-network",
  });
  const [createShareLink, createState] = useMutation<CreateShareLinkData>(CREATE_PROGRAMME_SHARE_LINK_MUTATION);
  const shareLinks = linksQuery.data?.programmeShareLinks ?? [];
  const totalViews = shareLinks.reduce((sum, link) => sum + link.viewCount, 0);
  const totalEnrolments = shareLinks.reduce((sum, link) => sum + link.enrolmentCount, 0);
  const conversionRate = totalViews > 0 ? Math.round((totalEnrolments / totalViews) * 100) : 0;

  async function handleCreateShareLink() {
    setError(null);
    setCopied(false);
    try {
      const response = await createShareLink({
        variables: {
          programmeId: programme.id,
          label: `Public enrolment for ${programme.name}`,
        },
      });
      setShareLink(response.data?.createProgrammeShareLink.shareLink ?? null);
      await linksQuery.refetch();
    } catch (err) {
      setError(mapError(err));
    }
  }

  async function handleCopy() {
    if (!shareLink?.shareUrl) return;
    setError(null);
    try {
      await navigator.clipboard.writeText(shareLink.shareUrl);
      setCopied(true);
    } catch {
      setError("Copy failed. Select the link and copy it manually.");
    }
  }

  const disabled = !canEnrolPatients || createState.loading || programme.status !== "ACTIVE" || !programme.enrolmentOpen;

  return (
    <div id="share-care-plan" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-text">Share care programme</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            Public programme offer, package prices, and enrolment link.
          </p>
        </div>
        <Button type="button" size="sm" variant="secondary" disabled={disabled} onClick={() => void handleCreateShareLink()}>
          <Share2 className="size-4" />
          {createState.loading ? "Creating..." : shareLink ? "Create new share link" : "Share care programme"}
        </Button>
      </div>
      {error ? <p className="mt-3 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">{error}</p> : null}
      {shareLink ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input readOnly value={shareLink.shareUrl} className="font-mono text-xs" aria-label="Programme share link" />
          <Button type="button" size="sm" onClick={() => void handleCopy()}>
            <Copy className="size-4" />
            {copied ? "Copied" : "Copy share link"}
          </Button>
        </div>
      ) : null}
      {programme.status !== "ACTIVE" || !programme.enrolmentOpen ? (
        <p className="mt-3 text-xs text-muted">Public enrolment requires an active programme with enrolment open.</p>
      ) : null}
      <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
        <StatTile label="Link views" value={totalViews} />
        <StatTile label="Registrations" value={totalEnrolments} />
        <StatTile label="Conversion" value={`${conversionRate}%`} />
      </div>
      {shareLinks.length ? (
        <div className="mt-4 space-y-2">
          {shareLinks.slice(0, 4).map((link) => (
            <div key={link.id} className="rounded-lg border border-border px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-text">{link.label || "Public enrolment link"}</p>
                <Badge variant={link.active ? "success" : "secondary"}>{link.active ? "Active" : "Inactive"}</Badge>
              </div>
              <div className="mt-2 grid gap-2 text-xs text-muted sm:grid-cols-3">
                <span>{link.viewCount} views</span>
                <span>{link.enrolmentCount} registrations</span>
                <span>{link.lastUsedAt ? `Last joined ${new Date(link.lastUsedAt).toLocaleDateString()}` : "No joins yet"}</span>
              </div>
            </div>
          ))}
        </div>
      ) : linksQuery.loading ? (
        <p className="mt-3 text-xs text-muted">Loading link activity...</p>
      ) : null}
    </div>
  );
}

function isScheduleDue(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  return date <= today;
}

function isWithinThisWeek(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekEnd = new Date(today);
  weekEnd.setDate(today.getDate() + 7);
  weekEnd.setHours(23, 59, 59, 999);
  return date >= today && date <= weekEnd;
}

function ProgrammeSchedulePanel({ items }: { items: ProgrammeScheduleItem[] }) {
  const [tab, setTab] = useState<"due" | "week" | "upcoming" | "completed">("due");
  const openItems = items.filter((item) => !["DONE", "SKIPPED", "CANCELLED"].includes(item.status));
  const dueItems = openItems.filter((item) => isScheduleDue(item.scheduledDate));
  const weekItems = openItems.filter((item) => isWithinThisWeek(item.scheduledDate));
  const upcomingItems = openItems.filter((item) => !isScheduleDue(item.scheduledDate));
  const completedItems = items.filter((item) => item.status === "DONE");
  const tabItems = {
    due: dueItems,
    week: weekItems,
    upcoming: upcomingItems,
    completed: completedItems,
  };
  const visible = tabItems[tab].slice(0, 10);
  const tabs = [
    { id: "due" as const, label: "Due", count: dueItems.length },
    { id: "week" as const, label: "This week", count: weekItems.length },
    { id: "upcoming" as const, label: "Upcoming", count: upcomingItems.length },
    { id: "completed" as const, label: "Completed", count: completedItems.length },
  ];

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle icon={CalendarRange} count={openItems.length}>Care Journey Calendar</PanelTitle>
      </PanelHeader>
      <PanelBody className="grid gap-3 sm:grid-cols-3">
        <StatTile label="Due now" value={dueItems.length} tone={dueItems.length ? "warning" : "success"} />
        <StatTile label="This week" value={weekItems.length} />
        <StatTile label="Completed" value={completedItems.length} tone="success" />
      </PanelBody>
      <PanelBody className="border-t border-border pt-0">
        <div className="flex flex-wrap gap-2">
          {tabs.map((item) => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant={tab === item.id ? "primary" : "secondary"}
              onClick={() => setTab(item.id)}
            >
              {item.label} {item.count}
            </Button>
          ))}
        </div>
      </PanelBody>
      {visible.length === 0 ? (
        <PanelEmpty>{items.length === 0 ? "No active care journey items yet. Activate a care plan with a follow-up schedule to generate this calendar." : "No items in this view."}</PanelEmpty>
      ) : (
        <PanelList>
          {visible.map((item) => (
            <div key={item.id} className="px-5 py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={isScheduleDue(item.scheduledDate) ? "warning" : statusVariant(item.status)}>
                      {item.dayNumber ? `Day ${item.dayNumber}` : titleCase(item.status)}
                    </Badge>
                    <p className="text-xs text-muted">{formatDateRange(item.scheduledDate, item.scheduledEndDate)}</p>
                  </div>
                  <p className="mt-2 break-words text-sm font-semibold text-text">{item.title}</p>
                  <p className="mt-1 text-xs text-muted">
                    {item.patient.fullName || item.patient.email || "Patient"} | {titleCase(item.eventType)}
                    {item.provider?.displayName ? ` | ${item.provider.displayName}` : ""}
                  </p>
                </div>
                {item.eventType === "VIDEO_CONSULTATION" || item.eventType === "CONSULTANT_REVIEW" ? (
                  <Button href={`/consultant/patients/${item.patient.id}`} size="sm" variant="secondary">
                    Open patient
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </PanelList>
      )}
    </Panel>
  );
}

function CareTeamAndActivation({
  selectedEnrolment,
  onChanged,
}: {
  selectedEnrolment: ProgrammeEnrolment | null;
  onChanged: () => Promise<void> | void;
}) {
  const checklist = readinessItems(selectedEnrolment);
  return (
    <Panel>
      <PanelHeader>
        <PanelTitle icon={Users}>Readiness And Care Team</PanelTitle>
      </PanelHeader>
      <PanelBody className="space-y-4">
        {selectedEnrolment ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div>
                <p className="text-sm font-semibold">
                  {selectedEnrolment.patient.fullName ??
                    selectedEnrolment.patient.email}
                </p>
                <p className="text-xs text-muted">
                  Lead clinician:{" "}
                  {selectedEnrolment.leadProvider?.displayName ??
                    "Not assigned"}
                </p>
              </div>
              <ProgrammeEnrolmentActions
                key={selectedEnrolment.id}
                enrolment={selectedEnrolment}
                onChanged={onChanged}
              />
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              {checklist.map((item) => (
                <div key={item.label} className="border-b border-border py-3">
                  <div className="flex items-center gap-2">
                    {item.ready ? (
                      <CheckCircle2 className="size-4 text-success" />
                    ) : (
                      <Circle className="size-4 text-warning" />
                    )}
                    <p className="text-sm font-medium">{item.label}</p>
                  </div>
                  <p className="mt-1 text-xs text-muted">{item.detail}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedEnrolment.careTeamAssignments
                .filter((assignment) => assignment.active)
                .map((assignment) => (
                  <Badge key={assignment.id} variant="secondary">
                    {labelForChoice(
                      PROGRAMME_CARE_TEAM_ROLE_OPTIONS,
                      assignment.role,
                    )}
                    :{" "}
                    {assignment.provider?.displayName ??
                      assignment.assignedUserDisplayName}
                  </Badge>
                ))}
            </div>
          </>
        ) : (
          <PanelEmpty>
            Select an enrolled patient to review activation readiness.
          </PanelEmpty>
        )}
      </PanelBody>
    </Panel>
  );
}

type CohortForm = {
  label: string;
  startsAt: string;
  durationMonths: string;
  endsAt: string;
  maxCapacity: string;
  enrolmentOpensAt: string;
  enrolmentClosesAt: string;
};

const emptyCohortForm: CohortForm = {
  label: "",
  startsAt: "",
  durationMonths: "3",
  endsAt: "",
  maxCapacity: "",
  enrolmentOpensAt: "",
  enrolmentClosesAt: "",
};

function cohortFormFromData(cohort: ProgrammeCohort): CohortForm {
  return {
    label: cohort.label,
    startsAt: cohort.startsAt ?? "",
    durationMonths: String(cohort.durationMonths ?? 3),
    endsAt: cohort.endsAt ?? "",
    maxCapacity: cohort.maxCapacity != null ? String(cohort.maxCapacity) : "",
    enrolmentOpensAt: cohort.enrolmentOpensAt ? cohort.enrolmentOpensAt.slice(0, 16) : "",
    enrolmentClosesAt: cohort.enrolmentClosesAt ? cohort.enrolmentClosesAt.slice(0, 16) : "",
  };
}

function cohortStatusActions(status: string) {
  const s = status.toUpperCase();
  if (s === "DRAFT") return [{ action: "open" as const, label: "Open for enrolment" }];
  if (s === "OPEN") return [{ action: "activate" as const, label: "Activate cohort" }];
  if (s === "ACTIVE") return [{ action: "complete" as const, label: "Complete cohort" }];
  return [];
}

function ProgrammeCohortsPanel({ programmeId, canManage }: { programmeId: string; canManage: boolean }) {
  const [editing, setEditing] = useState<ProgrammeCohort | "new" | null>(null);
  const [form, setForm] = useState<CohortForm>(emptyCohortForm);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const cohortsQuery = useQuery<{ programmeCohorts: ProgrammeCohort[] }>(PROGRAMME_COHORTS_QUERY, {
    variables: { programmeId },
    fetchPolicy: "cache-and-network",
  });
  const cohorts = cohortsQuery.data?.programmeCohorts ?? [];

  const [createCohort, createState] = useMutation(CREATE_PROGRAMME_COHORT_MUTATION);
  const [updateCohort, updateState] = useMutation(UPDATE_PROGRAMME_COHORT_MUTATION);
  const [openCohort, openState] = useMutation(OPEN_PROGRAMME_COHORT_MUTATION);
  const [activateCohort, activateState] = useMutation(ACTIVATE_PROGRAMME_COHORT_MUTATION);
  const [completeCohort, completeState] = useMutation(COMPLETE_PROGRAMME_COHORT_MUTATION);
  const [cancelCohort, cancelState] = useMutation(CANCEL_PROGRAMME_COHORT_MUTATION);

  const saving =
    createState.loading || updateState.loading || openState.loading ||
    activateState.loading || completeState.loading || cancelState.loading;

  function openCreate() {
    setForm(emptyCohortForm);
    setError(null);
    setEditing("new");
  }

  function openEdit(cohort: ProgrammeCohort) {
    setForm(cohortFormFromData(cohort));
    setError(null);
    setEditing(cohort);
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setError(null);
    const data: Record<string, unknown> = {
      label: form.label.trim(),
      startsAt: form.startsAt || undefined,
      durationMonths: form.durationMonths ? parseInt(form.durationMonths, 10) : undefined,
      endsAt: form.endsAt || undefined,
      maxCapacity: form.maxCapacity ? parseInt(form.maxCapacity, 10) : undefined,
      enrolmentOpensAt: form.enrolmentOpensAt || undefined,
      enrolmentClosesAt: form.enrolmentClosesAt || undefined,
    };
    try {
      if (editing === "new") {
        await createCohort({ variables: { programmeId, data } });
      } else if (editing) {
        await updateCohort({ variables: { cohortId: editing.id, data } });
      }
      await cohortsQuery.refetch();
      setEditing(null);
    } catch (err) {
      setError(mapError(err));
    }
  }

  async function handleLifecycle(cohortId: string, action: string) {
    if (saving) return;
    setError(null);
    try {
      if (action === "open") await openCohort({ variables: { cohortId } });
      else if (action === "activate") await activateCohort({ variables: { cohortId } });
      else if (action === "complete") await completeCohort({ variables: { cohortId } });
      await cohortsQuery.refetch();
    } catch (err) {
      setError(mapError(err));
    }
  }

  async function handleCancel() {
    if (!cancellingId || saving) return;
    setError(null);
    try {
      await cancelCohort({ variables: { cohortId: cancellingId, reason: cancelReason.trim() || undefined } });
      await cohortsQuery.refetch();
      setCancellingId(null);
      setCancelReason("");
    } catch (err) {
      setError(mapError(err));
    }
  }

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle icon={CalendarRange} count={cohorts.length}>Cohorts</PanelTitle>
        <div className="flex gap-2">
          {canManage ? (
            <Link href={`/consultant/programmes/${programmeId}/team`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-text hover:bg-background">
              <Users className="size-4" />
              Default team
            </Link>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            title="Refresh cohorts"
            aria-label="Refresh cohorts"
            disabled={cohortsQuery.loading}
            onClick={() => void cohortsQuery.refetch()}
          >
            <RefreshCw className="size-4" />
          </Button>
          <Button type="button" size="sm" disabled={!canManage} onClick={openCreate}>
            <Plus className="size-4" />
            New cohort
          </Button>
        </div>
      </PanelHeader>
      <PanelBody>
        {error && !editing && !cancellingId ? (
          <p role="alert" className="mb-3 text-sm text-danger">{error}</p>
        ) : null}
        {cohortsQuery.error ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p role="alert" className="text-sm text-danger">{mapError(cohortsQuery.error)}</p>
            <Button type="button" size="sm" variant="secondary" disabled={cohortsQuery.loading} onClick={() => void cohortsQuery.refetch()}><RefreshCw className="size-4" /> Try again</Button>
          </div>
        ) : cohorts.length === 0 ? (
          <PanelEmpty className="rounded-lg border border-dashed border-border">
            {cohortsQuery.loading
              ? "Loading cohorts..."
              : "No cohorts created yet. Create a cohort to group patients by intake period."}
          </PanelEmpty>
        ) : (
          <ul className="divide-y divide-border">
            {cohorts.map((cohort) => { const actions = cohortStatusActions(cohort.status); return <li key={cohort.id} className="space-y-3 py-4 first:pt-0 last:pb-0"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-semibold">{cohort.label}</h3><p className="mt-1 text-sm text-muted">{formatDateRange(cohort.startsAt, cohort.endsAt)}{cohort.durationMonths ? ` · ${cohort.durationMonths} months` : ""}</p></div><Badge variant={statusVariant(cohort.status)}>{titleCase(cohort.status)}</Badge></div><dl className="grid grid-cols-2 gap-3 text-sm sm:max-w-md"><div><dt className="text-xs text-muted">Enrolled</dt><dd className="mt-1 font-medium tabular-nums">{cohort.enrolledCount ?? 0}{cohort.maxCapacity != null ? ` / ${cohort.maxCapacity}` : ""}</dd></div><div><dt className="text-xs text-muted">Capacity</dt><dd className="mt-1 font-medium">{cohort.maxCapacity != null ? cohort.maxCapacity : "Unlimited"}</dd></div></dl><div className="flex flex-wrap gap-2">{canManage ? <Link href={`/consultant/programmes/${programmeId}/team?cohortId=${cohort.id}`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-text hover:bg-background"><Users className="size-4" />Manage care team</Link> : null}{actions.map((a) => <Button key={a.action} type="button" size="sm" variant="secondary" disabled={!canManage || saving} onClick={() => void handleLifecycle(cohort.id, a.action)}>{a.label}</Button>)}{cohort.status.toUpperCase() === "DRAFT" ? <Button type="button" size="sm" variant="ghost" title="Edit cohort" disabled={!canManage || saving} onClick={() => openEdit(cohort)}><Pencil className="size-4" /><span className="sr-only">Edit cohort</span></Button> : null}{!["COMPLETED", "CANCELLED"].includes(cohort.status.toUpperCase()) ? <Button type="button" size="sm" variant="ghost" title="Cancel cohort" disabled={!canManage || saving} onClick={() => { setError(null); setCancelReason(""); setCancellingId(cohort.id); }}><X className="size-4 text-danger" /><span className="sr-only">Cancel cohort</span></Button> : null}</div></li>; })}
          </ul>
        )}
      </PanelBody>

      {editing ? (
        <DetailModal
          title={editing === "new" ? "Create cohort" : `Edit cohort: ${editing.label}`}
          onClose={() => { if (!saving) setEditing(null); }}
          className="sm:max-w-xl"
        >
          <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
            {error ? (
              <p role="alert" className="text-sm text-danger">{error}</p>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="cohort-label">Cohort label</Label>
              <Input
                id="cohort-label"
                value={form.label}
                disabled={saving}
                onChange={(e) => setForm((c) => ({ ...c, label: e.target.value }))}
                placeholder="e.g. January 2027 intake"
              />
            </div>
            <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="space-y-1.5">
                <Label htmlFor="cohort-starts-at">Start date</Label>
                <Input
                  id="cohort-starts-at"
                  type="date"
                  value={form.startsAt}
                  disabled={saving}
                  onChange={(e) => setForm((c) => ({ ...c, startsAt: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cohort-duration">Duration (months)</Label>
                <Input
                  id="cohort-duration"
                  type="number"
                  min={1}
                  value={form.durationMonths}
                  disabled={saving}
                  onChange={(e) => setForm((c) => ({ ...c, durationMonths: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cohort-ends-at">End date <span className="font-normal text-muted">(auto-calculated if blank)</span></Label>
                <Input
                  id="cohort-ends-at"
                  type="date"
                  value={form.endsAt}
                  disabled={saving}
                  onChange={(e) => setForm((c) => ({ ...c, endsAt: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cohort-capacity">Max capacity <span className="font-normal text-muted">(optional)</span></Label>
                <Input
                  id="cohort-capacity"
                  type="number"
                  min={1}
                  value={form.maxCapacity}
                  disabled={saving}
                  onChange={(e) => setForm((c) => ({ ...c, maxCapacity: e.target.value }))}
                  placeholder="Unlimited"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cohort-enrolment-opens">Enrolment opens <span className="font-normal text-muted">(optional)</span></Label>
                <Input
                  id="cohort-enrolment-opens"
                  type="datetime-local"
                  value={form.enrolmentOpensAt}
                  disabled={saving}
                  onChange={(e) => setForm((c) => ({ ...c, enrolmentOpensAt: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cohort-enrolment-closes">Enrolment closes <span className="font-normal text-muted">(optional)</span></Label>
                <Input
                  id="cohort-enrolment-closes"
                  type="datetime-local"
                  value={form.enrolmentClosesAt}
                  disabled={saving}
                  onChange={(e) => setForm((c) => ({ ...c, enrolmentClosesAt: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" size="sm" variant="secondary" disabled={saving} onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saving || !form.label.trim() || !form.startsAt || !form.durationMonths}>
                <Save className="size-4" />
                {saving ? "Saving..." : editing === "new" ? "Create cohort" : "Save changes"}
              </Button>
            </div>
          </form>
        </DetailModal>
      ) : null}

      {cancellingId ? (
        <DetailModal
          title="Cancel cohort"
          subtitle={cohorts.find((c) => c.id === cancellingId)?.label}
          onClose={() => { if (!saving) setCancellingId(null); }}
          className="sm:max-w-lg"
        >
          {error ? (
            <p role="alert" className="mb-3 text-sm text-danger">{error}</p>
          ) : null}
          <p className="text-sm text-muted">
            Cancelling a cohort stops new enrolments. Existing enrolments are not affected.
          </p>
          <div className="mt-3 space-y-1.5">
            <Label htmlFor="cohort-cancel-reason">Reason (optional)</Label>
            <Textarea
              id="cohort-cancel-reason"
              value={cancelReason}
              disabled={saving}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" size="sm" variant="secondary" disabled={saving} onClick={() => setCancellingId(null)}>
              Keep cohort
            </Button>
            <Button type="button" size="sm" disabled={saving} onClick={() => void handleCancel()}>
              <X className="size-4" />
              {saving ? "Cancelling..." : "Cancel cohort"}
            </Button>
          </div>
        </DetailModal>
      ) : null}
    </Panel>
  );
}

function ProgrammeDetailsView({ programmeId }: { programmeId: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const canManageProgrammes = hasProgrammePermission(user, "programme.manage");
  const canEnrolPatients = hasProgrammePermission(user, "programme.enrol");
  const [activeTab, setActiveTab] = useUrlState("tab", "overview", programmePlanTabs.map((tab) => tab.key));
  const [enrolmentModalOpen, setEnrolmentModalOpen] = useState(false);
  const [selectedEnrolmentId, setSelectedEnrolmentId] = useState<string | null>(null);
  const [patientSearch, setPatientSearch] = useState("");
  const [journeyView, setJourneyView] = useUrlState("journeyTab", "milestones", ["milestones", "schedule"]);
  const [lifecycleAction, setLifecycleAction] = useState<
    "activate" | "pause" | "resume" | "archive" | "delete" | null
  >(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const programmeQuery = useQuery<ProgrammeData>(CARE_PROGRAMME_QUERY, {
    variables: { id: programmeId },
    fetchPolicy: "cache-and-network",
  });
  const enrolmentsQuery = useQuery<EnrolmentsData>(CLINIC_PROGRAMME_ENROLMENTS_QUERY, {
    variables: { programmeId },
    fetchPolicy: "cache-and-network",
  });
  const scheduleQuery = useQuery<ClinicScheduleData>(CLINIC_PROGRAMME_SCHEDULE_QUERY, {
    variables: { programmeId },
    fetchPolicy: "cache-and-network",
    skip: activeTab !== "journey",
  });
  const programme = programmeQuery.data?.careProgramme ?? null;
  const enrolments = enrolmentsQuery.data?.clinicProgrammeEnrolments ?? [];
  const selectedEnrolment =
    enrolments.find((enrolment) => enrolment.id === selectedEnrolmentId) ?? null;
  const filteredEnrolments = enrolments.filter((enrolment) =>
    [
      enrolment.patient.fullName,
      enrolment.patient.email,
      enrolment.patient.id,
      enrolment.leadProvider?.displayName,
    ].some((value) => value?.toLowerCase().includes(patientSearch.trim().toLowerCase())),
  );
  const [activateProgramme, activateState] = useMutation(ACTIVATE_CARE_PROGRAMME_MUTATION);
  const [pauseProgramme, pauseState] = useMutation(PAUSE_CARE_PROGRAMME_MUTATION);
  const [resumeProgramme, resumeState] = useMutation(RESUME_CARE_PROGRAMME_MUTATION);
  const [archiveProgramme, archiveState] = useMutation(ARCHIVE_CARE_PROGRAMME_MUTATION);
  const [deleteProgramme, deleteState] = useMutation<{
    deleteCareProgramme: { deletedId: string; ok: boolean };
  }>(DELETE_CARE_PROGRAMME_MUTATION, {
    update(cache, { data }) {
      if (!data?.deleteCareProgramme.ok) return;
      const cacheId = cache.identify({
        __typename: "CareProgrammeType",
        id: data.deleteCareProgramme.deletedId,
      });
      if (cacheId) cache.evict({ id: cacheId });
      cache.evict({ id: "ROOT_QUERY", fieldName: "myCareProgrammes" });
      cache.gc();
    },
  });
  const saving =
    activateState.loading ||
    pauseState.loading ||
    resumeState.loading ||
    archiveState.loading ||
    deleteState.loading;
  const canDeleteProgramme = Boolean(
    Array.isArray(enrolmentsQuery.data?.clinicProgrammeEnrolments) &&
    !enrolmentsQuery.loading &&
    !enrolmentsQuery.error &&
    enrolments.length === 0,
  );

  async function refetchAll() {
    await programmeQuery.refetch();
    await enrolmentsQuery.refetch();
    if (activeTab === "journey") await scheduleQuery.refetch();
  }

  async function confirmLifecycle(event: FormEvent) {
    event.preventDefault();
    if (!programme || !lifecycleAction || saving || !canManageProgrammes) return;
    setError(null);
    try {
      if (lifecycleAction === "delete") {
        if (!canDeleteProgramme || reason.trim() !== programme.name.trim()) return;
        const response = await deleteProgramme({ variables: { programmeId: programme.id } });
        if (!response.data?.deleteCareProgramme.ok) {
          throw new Error("Programme deletion was not confirmed. Please try again.");
        }
        router.replace("/consultant/programmes");
        return;
      }
      const variables = { programmeId: programme.id, reason: reason.trim() || undefined };
      if (lifecycleAction === "activate") await activateProgramme({ variables });
      if (lifecycleAction === "pause") await pauseProgramme({ variables });
      if (lifecycleAction === "resume") await resumeProgramme({ variables });
      if (lifecycleAction === "archive")
        await archiveProgramme({
          variables: { ...variables, reason: reason.trim() || "Archived by admin" },
        });
      await refetchAll();
      setLifecycleAction(null);
      setReason("");
    } catch (err) {
      setError(mapError(err));
    }
  }

  if (!programme && programmeQuery.loading) return <PanelEmpty>Loading programme...</PanelEmpty>;
  if (!programme) return <PanelEmpty>Programme not found.</PanelEmpty>;
  const settings = parseProgrammeSettings(programme.settingsJson);

  return (
    <div className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <Button
            href="/consultant/programmes"
            size="sm"
            variant="ghost"
            title="Back to programmes"
            aria-label="Back to programmes"
            className="size-9 shrink-0 px-0"
          >
            <ArrowLeft className="size-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="min-w-0 break-words text-xl font-semibold leading-snug text-ink">{programme.name}</h1>
              <Badge variant={statusVariant(programme.status)}>{titleCase(programme.status)}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted">
              {programme.organization?.name ?? programme.code} |{" "}
              {formatDateRange(programme.startsAt, programme.endsAt)}
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          disabled={!canEnrolPatients}
          onClick={() => setEnrolmentModalOpen(true)}
        >
          <UserPlus className="size-4" />
          Enrol patient
        </Button>
      </header>

      <div
        role="tablist"
        aria-label="Programme sections"
        className="flex flex-wrap gap-1 border-b border-border"
      >
        {programmePlanTabs.map((tab, index) => (
          <button
            key={tab.key}
            id={`programme-tab-${tab.key}`}
            role="tab"
            aria-selected={activeTab === tab.key}
            aria-controls={`programme-panel-${tab.key}`}
            tabIndex={activeTab === tab.key ? 0 : -1}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            onKeyDown={(event) => {
              let next = index;
              if (event.key === "ArrowRight") next = (index + 1) % programmePlanTabs.length;
              else if (event.key === "ArrowLeft")
                next = (index - 1 + programmePlanTabs.length) % programmePlanTabs.length;
              else if (event.key === "Home") next = 0;
              else if (event.key === "End") next = programmePlanTabs.length - 1;
              else return;
              event.preventDefault();
              setActiveTab(programmePlanTabs[next].key);
              (
                event.currentTarget.parentElement?.children[next] as HTMLButtonElement | undefined
              )?.focus();
            }}
            className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/30 ${activeTab === tab.key ? "border-primary text-primary" : "border-transparent text-muted hover:text-text"}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`programme-panel-${activeTab}`}
        aria-labelledby={`programme-tab-${activeTab}`}
      >
        {activeTab === "overview" ? (
          <Panel>
            <PanelHeader>
              <PanelTitle icon={ClipboardList}>Programme Overview</PanelTitle>
            </PanelHeader>
            <PanelBody>
              <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ["Programme code", programme.code],
                  [
                    "Duration",
                    programme.defaultDurationDays
                      ? `${programme.defaultDurationDays} days`
                      : "Open-ended",
                  ],
                  ["Monitoring", `Every ${programme.defaultMonitoringCadenceDays} day(s)`],
                  ["Enrolment", programme.enrolmentOpen ? "Open" : "Closed"],
                  ["Patients", String(enrolments.length)],
                  [
                    "Clinically ready",
                    String(enrolments.filter((item) => item.carePlanReady).length),
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs font-medium text-muted">{label}</dt>
                    <dd className="mt-1 text-sm font-semibold text-text">{value}</dd>
                  </div>
                ))}
              </dl>
              <dl className="mt-6 grid gap-5 border-t border-border pt-5 md:grid-cols-2">
                {[
                  ["Description", programme.description],
                  ["Patient offer", settings.patientOffer],
                  ["Who it is for", settings.whoItIsFor],
                  ["After joining", settings.whatHappensNext],
                ]
                  .filter(([, value]) => Boolean(value))
                  .map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs font-medium text-muted">{label}</dt>
                      <dd className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-text">
                        {value}
                      </dd>
                    </div>
                  ))}
              </dl>
              {canManageProgrammes ? (
                <div className="mt-6 flex flex-wrap gap-2 border-t border-border pt-5">
                  <Button type="button" size="sm" variant="secondary" onClick={() => setActiveTab("cohorts")}>
                    <CalendarRange className="size-4" />
                    Manage cohorts
                  </Button>
                  <Button href={`/consultant/programmes/${programme.id}/team`} size="sm" variant="secondary">
                    <Users className="size-4" />
                    Manage care team
                  </Button>
                  <Button type="button" size="sm" variant="secondary" onClick={() => setActiveTab("meal")}>
                    <Utensils className="size-4" />
                    Meal plans
                  </Button>
                  <Button type="button" size="sm" variant="secondary" onClick={() => setActiveTab("exercise")}>
                    <Dumbbell className="size-4" />
                    Exercise plans
                  </Button>
                </div>
              ) : null}
            </PanelBody>
          </Panel>
        ) : null}

        {activeTab === "overview" ? <ProgrammeProviderOfferSettings key={`${programme.id}:${programme.updatedAt}`} programme={programme} canManage={canManageProgrammes} onSaved={() => programmeQuery.refetch()} /> : null}

        {activeTab === "general" || activeTab === "meal" || activeTab === "exercise" ? (
          <ProgrammeSharedPlansPanel
            key={activeTab}
            programmeId={programme.id}
            planType={
              activeTab === "general"
                ? "GENERAL"
                : activeTab === "meal"
                  ? "MEAL_PLAN"
                  : "EXERCISE_PLAN"
            }
            canManage={canManageProgrammes}
          />
        ) : null}

        {activeTab === "patients" ? (
          selectedEnrolment ? (
            <div className="space-y-3">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setSelectedEnrolmentId(null)}
              >
                <ArrowLeft className="size-4" />
                All patients
              </Button>
              <CareTeamAndActivation
                key={selectedEnrolment.id}
                selectedEnrolment={selectedEnrolment}
                onChanged={refetchAll}
              />
            </div>
          ) : (
            <Panel>
              <PanelHeader>
                <PanelTitle icon={Users} count={enrolments.length}>
                  Enrolled Patients
                </PanelTitle>
                <div className="flex flex-wrap gap-2">
                  {hasProgrammePermission(user, "billing.manage") ? (
                    <Button href="/consultant/billing" size="sm" variant="secondary">
                      Billing
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    title="Refresh patients"
                    aria-label="Refresh patients"
                    disabled={enrolmentsQuery.loading}
                    onClick={() => void enrolmentsQuery.refetch()}
                  >
                    <RefreshCw className="size-4" />
                  </Button>
                </div>
              </PanelHeader>
              <PanelBody className="border-b border-border">
                <div className="relative max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted" />
                  <Input
                    aria-label="Search patients"
                    placeholder="Search patients or lead clinician"
                    value={patientSearch}
                    onChange={(event) => setPatientSearch(event.target.value)}
                    className="pl-9"
                  />
                </div>
              </PanelBody>
              {enrolmentsQuery.error ? (
                <div className="flex flex-col items-center gap-3 py-8 text-center">
                  <p role="alert" className="text-sm text-danger">{mapError(enrolmentsQuery.error)}</p>
                  <Button type="button" size="sm" variant="secondary" disabled={enrolmentsQuery.loading} onClick={() => void enrolmentsQuery.refetch()}><RefreshCw className="size-4" /> Try again</Button>
                </div>
              ) : filteredEnrolments.length === 0 ? (
                <PanelEmpty>
                  {enrolmentsQuery.loading
                    ? "Loading patients..."
                    : patientSearch
                      ? "No matching patients."
                      : "No patients enrolled yet."}
                </PanelEmpty>
              ) : (
                <>
                <ul className="divide-y divide-border xl:hidden">
                    {filteredEnrolments.map((enrolment) => <li key={enrolment.id} className="space-y-3 px-5 py-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><h3 className="break-words font-semibold leading-snug">{enrolment.patient.fullName ?? enrolment.patient.email ?? enrolment.patient.id}</h3><p className="mt-1 break-words text-sm text-muted">Lead clinician: {enrolment.leadProvider?.displayName ?? "Unassigned"}</p></div><Badge variant={statusVariant(enrolment.status)} className="shrink-0">{titleCase(enrolment.status)}</Badge></div><dl className="grid grid-cols-2 gap-3 text-sm sm:max-w-md"><div><dt className="text-xs text-muted">Clinical plan</dt><dd className="mt-1 break-words">{enrolment.carePlanReady ? "Ready" : "Pending"}</dd></div><div><dt className="text-xs text-muted">Shared plans</dt><dd className="mt-1 break-words">{enrolment.hasSharedPlanAccess ? "Access active" : "Locked"}</dd></div><div className="col-span-2 flex justify-end"><Button type="button" size="sm" variant="secondary" onClick={() => setSelectedEnrolmentId(enrolment.id)}><Eye className="size-4" /> Manage</Button></div></dl></li>)}
                  </ul>
                <div className="hidden overflow-x-auto border-t border-border xl:block" role="region" aria-label="Enrolled patients" tabIndex={0}>
                  <table className="w-full min-w-[800px] table-fixed text-left text-sm">
                    <thead className="bg-background text-xs font-semibold uppercase tracking-wide text-muted">
                      <tr><th scope="col" className="w-[28%] px-4 py-3">Patient</th><th scope="col" className="w-[22%] px-3 py-3">Lead clinician</th><th scope="col" className="px-3 py-3">Status</th><th scope="col" className="px-3 py-3">Clinical plan</th><th scope="col" className="px-3 py-3">Shared plans</th><th scope="col" className="px-3 py-3 text-right">Action</th></tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredEnrolments.map((enrolment) => <tr key={enrolment.id} className="hover:bg-background/70"><th scope="row" className="px-4 py-3 text-left font-medium"><span className="block break-words">{enrolment.patient.fullName ?? enrolment.patient.email ?? enrolment.patient.id}</span></th><td className="break-words px-3 py-3 text-text">{enrolment.leadProvider?.displayName ?? "Unassigned"}</td><td className="px-3 py-3"><Badge variant={statusVariant(enrolment.status)} className="rounded-md px-2 py-1 tracking-normal">{titleCase(enrolment.status)}</Badge></td><td className="px-3 py-3 text-text">{enrolment.carePlanReady ? "Ready" : "Pending"}</td><td className="px-3 py-3 text-text">{enrolment.hasSharedPlanAccess ? "Access active" : "Locked"}</td><td className="px-3 py-3 text-right"><Button type="button" size="sm" variant="secondary" onClick={() => setSelectedEnrolmentId(enrolment.id)}><Eye className="size-4" /> Manage</Button></td></tr>)}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </Panel>
          )
        ) : null}

        {activeTab === "cohorts" ? (
          <ProgrammeCohortsPanel programmeId={programme.id} canManage={canManageProgrammes} />
        ) : null}

        {activeTab === "journey" ? (
          <div className="space-y-3">
            <div className="flex gap-1" role="group" aria-label="Care journey view">
              <Button
                type="button"
                size="sm"
                variant={journeyView === "milestones" ? "primary" : "secondary"}
                aria-pressed={journeyView === "milestones"}
                onClick={() => setJourneyView("milestones")}
              >
                Milestones
              </Button>
              <Button
                type="button"
                size="sm"
                variant={journeyView === "schedule" ? "primary" : "secondary"}
                aria-pressed={journeyView === "schedule"}
                onClick={() => setJourneyView("schedule")}
              >
                Patient schedule
              </Button>
            </div>
            {journeyView === "milestones" ? (
              <ProgrammePlanSummaryPanel programme={programme} />
            ) : scheduleQuery.error ? (
              <PanelEmpty>
                <p role="alert" className="text-danger">{mapError(scheduleQuery.error)}</p>
                <Button type="button" size="sm" variant="secondary" className="mt-3" disabled={scheduleQuery.loading} onClick={() => void scheduleQuery.refetch()}><RefreshCw className="size-4" /> Try again</Button>
              </PanelEmpty>
            ) : scheduleQuery.loading ? (
              <PanelEmpty>Loading schedule...</PanelEmpty>
            ) : (
              <ProgrammeSchedulePanel items={scheduleQuery.data?.clinicProgrammeSchedule ?? []} />
            )}
          </div>
        ) : null}

        {activeTab === "sharing" ? (
          <Panel>
            <PanelBody>
              <ProgrammeShareLinkPanel programme={programme} />
            </PanelBody>
          </Panel>
        ) : null}

        {activeTab === "pricing" ? <ProgrammePricingPanel programmeId={programmeId} /> : null}

        {activeTab === "settings" ? (
          <Panel>
            <PanelHeader>
              <PanelTitle icon={ClipboardList}>Programme Settings</PanelTitle>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={!canManageProgrammes || programme.status === "ARCHIVED"}
                onClick={() => router.push(`/consultant/programmes/setup?edit=${programmeId}`)}
              >
                <Pencil className="size-4" />
                {programme.status === "DRAFT" ? "Edit draft" : "Edit programme"}
              </Button>
            </PanelHeader>
            <PanelBody>
              <div className="divide-y divide-border">
                {[
                  {
                    action: "activate" as const,
                    label: "Activate programme",
                    description: "Open this draft programme for enrolment.",
                    icon: CheckCircle2,
                    allowed: programme.status === "DRAFT",
                  },
                  {
                    action: "pause" as const,
                    label: "Pause programme",
                    description: "Temporarily pause the active programme.",
                    icon: PauseCircle,
                    allowed: programme.status === "ACTIVE",
                  },
                  {
                    action: "resume" as const,
                    label: "Resume programme",
                    description: "Restore this paused programme.",
                    icon: PlayCircle,
                    allowed: programme.status === "PAUSED",
                  },
                  {
                    action: "archive" as const,
                    label: "Archive programme",
                    description:
                      "Retire the programme and preserve its patient and billing history.",
                    icon: Archive,
                    allowed: programme.status !== "ARCHIVED",
                  },
                ]
                  .filter((item) => item.allowed)
                  .map((item) => (
                    <div
                      key={item.action}
                      className="flex flex-wrap items-center justify-between gap-3 py-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-text">{item.label}</p>
                        <p className="mt-1 text-xs text-muted">{item.description}</p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={!canManageProgrammes || saving}
                        onClick={() => {
                          setError(null);
                          setReason("");
                          setLifecycleAction(item.action);
                        }}
                      >
                        <item.icon className="size-4" />
                        {titleCase(item.action)}
                      </Button>
                    </div>
                  ))}
                {programme.status === "ARCHIVED" ? (
                  <p className="py-4 text-sm text-muted">This programme is archived.</p>
                ) : null}
                <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-danger">Delete programme</p>
                    <p className="mt-1 text-xs text-muted">
                      {enrolmentsQuery.loading
                        ? "Checking enrolment history..."
                        : enrolmentsQuery.error ||
                            !Array.isArray(enrolmentsQuery.data?.clinicProgrammeEnrolments)
                          ? "Unable to verify enrolment history. Refresh patients before deleting."
                          : enrolments.length > 0
                            ? "This programme has enrolments, including any completed or withdrawn patients. Use Archive instead."
                            : "Permanently remove this programme and its plans, prices, monitoring defaults, and share links."}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="text-danger"
                    disabled={!canManageProgrammes || saving || !canDeleteProgramme}
                    onClick={() => {
                      setError(null);
                      setReason("");
                      setLifecycleAction("delete");
                    }}
                  >
                    <Trash2 className="size-4" />
                    Delete
                  </Button>
                </div>
              </div>
            </PanelBody>
          </Panel>
        ) : null}
      </div>

      {lifecycleAction ? (
        <DetailModal
          title={`${titleCase(lifecycleAction)} programme`}
          subtitle={programme.name}
          onClose={() => {
            if (!saving) setLifecycleAction(null);
          }}
          className="sm:max-w-lg"
        >
          <form onSubmit={(event) => void confirmLifecycle(event)} className="space-y-4">
            {error ? (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            ) : null}
            <p className="text-sm text-muted">
              {lifecycleAction === "delete"
                ? "This permanently deletes the programme, all its care, meal, and exercise plans and items, prices, monitoring defaults, and share links. This cannot be undone. Any enrolment, including completed or withdrawn enrolments, blocks deletion."
                : lifecycleAction === "archive"
                  ? "The programme will be retired. Patient and billing history will be preserved."
                  : `Confirm that you want to ${lifecycleAction} this programme.`}
            </p>
            {lifecycleAction === "delete" ? (
              <div className="space-y-1.5">
                <Label htmlFor="programme-delete-confirmation">
                  Type the programme name to confirm
                </Label>
                <Input
                  id="programme-delete-confirmation"
                  value={reason}
                  disabled={saving}
                  autoComplete="off"
                  onChange={(event) => setReason(event.target.value)}
                  placeholder={programme.name}
                />
              </div>
            ) : null}
            {lifecycleAction === "pause" || lifecycleAction === "archive" ? (
              <div className="space-y-1.5">
                <Label htmlFor="programme-lifecycle-reason">Reason (optional)</Label>
                <Textarea
                  id="programme-lifecycle-reason"
                  value={reason}
                  disabled={saving}
                  onChange={(event) => setReason(event.target.value)}
                />
              </div>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={saving}
                onClick={() => setLifecycleAction(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={
                  saving ||
                  (lifecycleAction === "delete" &&
                    (!canDeleteProgramme || reason.trim() !== programme.name.trim()))
                }
              >
                {lifecycleAction === "delete" ? <Trash2 className="size-4" /> : null}
                {saving
                  ? lifecycleAction === "delete"
                    ? "Deleting..."
                    : "Saving..."
                  : `Confirm ${lifecycleAction}`}
              </Button>
            </div>
          </form>
        </DetailModal>
      ) : null}

      {enrolmentModalOpen ? (
        <DetailModal
          title="Enrol patient"
          subtitle={programme.name}
          onClose={() => setEnrolmentModalOpen(false)}
          className="sm:max-w-2xl"
          footer={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setEnrolmentModalOpen(false)}
            >
              Close
            </Button>
          }
        >
          <EnrolmentForm
            programme={programme}
            onDone={() => {
              setEnrolmentModalOpen(false);
              void refetchAll();
            }}
          />
        </DetailModal>
      ) : null}
    </div>
  );
}

export function ProgrammeAdminDashboard({
  workflow = "overview",
  programmeId,
}: {
  workflow?: ProgrammeAdminWorkflow;
  programmeId?: string;
}) {
  return (
    <div className="min-w-0 [overflow-wrap:anywhere]">
      {workflow === "setup" ? (
        <ProgrammeSetupForm programmeId={programmeId} />
      ) : workflow === "journey" && programmeId ? (
        <ProgrammeJourneyEditor programmeId={programmeId} />
      ) : workflow === "details" && programmeId ? (
        <ProgrammeDetailsView programmeId={programmeId} />
      ) : (
        <ProgrammesListView />
      )}
    </div>
  );
}
