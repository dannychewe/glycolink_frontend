"use client";

import { FormEvent, useRef, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { CheckCircle2, ClipboardList, Dumbbell, Eye, Pencil, Plus, Save, RefreshCw, Trash2, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DetailModal } from "@/components/ui/detail-modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel, PanelBody, PanelEmpty, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getGraphQLErrorMessage } from "@/lib/auth/session";
import {
  CARE_PLAN_PROGRAMMES_QUERY,
  CREATE_CARE_PLAN_PROGRAMME_ITEM_MUTATION,
  CREATE_CARE_PLAN_PROGRAMME_MUTATION,
  CREATE_MEAL_ALTERNATIVE_MUTATION,
  DELETE_CARE_PLAN_PROGRAMME_ITEM_MUTATION,
  DELETE_CARE_PLAN_PROGRAMME_MUTATION,
  DELETE_MEAL_ALTERNATIVE_MUTATION,
  UPDATE_CARE_PLAN_PROGRAMME_ITEM_MUTATION,
  UPDATE_CARE_PLAN_PROGRAMME_MUTATION,
  UPDATE_MEAL_ALTERNATIVE_MUTATION,
  type CarePlanProgramme,
  type CarePlanProgrammePlanType,
  type MealAlternative,
} from "@/lib/programmes/graphql";

const mealTypeOptions = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
];

const exerciseIntensityOptions = [
  { value: "low", label: "Low" },
  { value: "moderate", label: "Moderate" },
  { value: "high", label: "High" },
];

const scheduleCadenceOptions = [
  { value: "monthly", label: "Monthly (day of month)" },
  { value: "weekly", label: "Weekly (day of week)" },
];

const planContentTypeOptions = [
  { value: "", label: "No attached content" },
  { value: "text", label: "Text" },
  { value: "video", label: "Video" },
  { value: "both", label: "Text and video" },
];
function mapError(error: unknown) {
  return getGraphQLErrorMessage(error, "We couldn’t complete that programme request. Please try again.");
}

function titleCase(value: string | null | undefined) {
  if (!value) return "Unknown";
  return value.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}

type CarePlanProgrammesData = {
  carePlanProgrammes: CarePlanProgramme[];
};

type ProgrammePlanForm = {
  title: string;
  description: string;
  instructions: string;
  monthNumber: string;
  phaseLabel: string;
  scheduleCadence: "monthly" | "weekly";
  sortOrder: string;
  startsOnDay: string;
  endsOnDay: string;
  durationDays: string;
  items: ProgrammePlanItemForm[];
};

type ProgrammePlanItemForm = {
  id?: string;
  clientId: string;
  title: string;
  mealType: string;
  exerciseType: string;
  dayNumber: string;
  timeOfDay: string;
  durationMinutes: string;
  intensity: string;
  instructions: string;
  description: string;
  contentType: "text" | "video" | "both" | "";
  videoUrl: string;
  bodyText: string;
  alternatives: ProgrammeMealAlternativeForm[];
};

type ProgrammeMealAlternativeForm = {
  id?: string;
  clientId: string;
  title: string;
  description: string;
  kcal: string;
  carbsG: string;
  proteinG: string;
  fatG: string;
};

function normalizePlanType(value: string | null | undefined): CarePlanProgrammePlanType {
  const normalized = (value ?? "").toUpperCase();
  if (normalized === "MEAL_PLAN" || normalized === "EXERCISE_PLAN" || normalized === "GENERAL") return normalized;
  return "GENERAL";
}

function planTitleForType(planType: CarePlanProgrammePlanType) {
  if (normalizePlanType(planType) === "MEAL_PLAN") return "Meal Plans";
  if (normalizePlanType(planType) === "EXERCISE_PLAN") return "Exercise Plans";
  return "Care Plans";
}

function emptyPlanItem(planType: CarePlanProgrammePlanType, sortOrder = 0): ProgrammePlanItemForm {
  const normalized = normalizePlanType(planType);
  return {
    clientId: `programme-plan-item-${Date.now()}-${sortOrder}`,
    title: "",
    mealType: normalized === "MEAL_PLAN" ? "breakfast" : "",
    exerciseType: "",
    dayNumber: "1",
    timeOfDay: "",
    durationMinutes: normalized === "EXERCISE_PLAN" ? "30" : "",
    intensity: normalized === "EXERCISE_PLAN" ? "moderate" : "",
    instructions: "",
    description: "",
    contentType: "text",
    videoUrl: "",
    bodyText: "",
    alternatives: [],
  };
}

function mealAlternativeFormFromAlternative(alternative: MealAlternative): ProgrammeMealAlternativeForm {
  return {
    id: alternative.id,
    clientId: alternative.id,
    title: alternative.title,
    description: alternative.description ?? "",
    kcal: String(alternative.kcal ?? ""),
    carbsG: String(alternative.carbsG ?? ""),
    proteinG: String(alternative.proteinG ?? ""),
    fatG: String(alternative.fatG ?? ""),
  };
}

function emptyMealAlternative(sortOrder = 0): ProgrammeMealAlternativeForm {
  return {
    clientId: `meal-alternative-${Date.now()}-${sortOrder}`,
    title: "",
    description: "",
    kcal: "",
    carbsG: "",
    proteinG: "",
    fatG: "",
  };
}

function emptyPlanForm(planType: CarePlanProgrammePlanType): ProgrammePlanForm {
  return {
    title: "",
    description: "",
    instructions: "",
    monthNumber: "",
    phaseLabel: "",
    scheduleCadence: "monthly",
    sortOrder: "0",
    startsOnDay: "1",
    endsOnDay: "",
    durationDays: "",
    items: [emptyPlanItem(planType)],
  };
}

function planFormFromPlan(plan: CarePlanProgramme): ProgrammePlanForm {
  const planType = normalizePlanType(plan.planType);
  return {
    title: plan.title,
    description: plan.description ?? "",
    instructions: plan.instructions ?? "",
    monthNumber: String(plan.monthNumber ?? ""),
    phaseLabel: plan.phaseLabel ?? "",
    scheduleCadence: plan.scheduleCadence?.toLowerCase() === "weekly" ? "weekly" : "monthly",
    sortOrder: String(plan.sortOrder ?? 0),
    startsOnDay: String(plan.startsOnDay ?? ""),
    endsOnDay: String(plan.endsOnDay ?? ""),
    durationDays: String(plan.durationDays ?? ""),
    items: plan.items.length
      ? plan.items.map((item) => ({
          id: item.id,
          clientId: item.id,
          title: item.title,
          mealType: item.mealType ?? (planType === "MEAL_PLAN" ? "breakfast" : ""),
          exerciseType: item.exerciseType ?? "",
          dayNumber: String(item.dayNumber ?? ""),
          timeOfDay: item.timeOfDay ?? "",
          durationMinutes: String(item.durationMinutes ?? ""),
          intensity: item.intensity ?? (planType === "EXERCISE_PLAN" ? "moderate" : ""),
          instructions: item.instructions ?? "",
          description: item.description ?? "",
          contentType: (item.contentType?.toLowerCase() as ProgrammePlanItemForm["contentType"]) ?? "",
          videoUrl: item.videoUrl ?? "",
          bodyText: item.bodyText ?? "",
          alternatives: (item.mealAlternatives ?? []).map(mealAlternativeFormFromAlternative),
        }))
      : [emptyPlanItem(planType)],
  };
}

function positiveNumberOrUndefined(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function planPayload(form: ProgrammePlanForm, planType: CarePlanProgrammePlanType, includeItems: boolean) {
  const payload: Record<string, unknown> = {
    title: form.title.trim(),
    description: form.description.trim() || null,
    planType: normalizePlanType(planType).toLowerCase(),
    monthNumber: positiveNumberOrUndefined(form.monthNumber) ?? null,
    phaseLabel: form.phaseLabel.trim() || null,
    scheduleCadence: form.scheduleCadence,
    sortOrder: Number(form.sortOrder) || 0,
    startsOnDay: positiveNumberOrUndefined(form.startsOnDay) ?? null,
    endsOnDay: positiveNumberOrUndefined(form.endsOnDay) ?? null,
    durationDays: positiveNumberOrUndefined(form.durationDays) ?? null,
    instructions: form.instructions.trim() || null,
    metadataJson: {},
  };
  if (includeItems) {
    payload.items = form.items
      .filter((item) => item.title.trim())
      .map((item, index) => itemPayload(item, planType, index));
  }
  return payload;
}

function itemPayload(item: ProgrammePlanItemForm, planType: CarePlanProgrammePlanType, index: number) {
  const normalized = normalizePlanType(planType);
  return {
    title: item.title.trim(),
    description: item.description.trim() || null,
    dayNumber: positiveNumberOrUndefined(item.dayNumber) ?? null,
    timeOfDay: item.timeOfDay || null,
    mealType: normalized === "MEAL_PLAN" ? item.mealType || null : null,
    exerciseType: normalized === "EXERCISE_PLAN" ? item.exerciseType.trim() || item.title.trim() : null,
    durationMinutes: normalized === "EXERCISE_PLAN" ? positiveNumberOrUndefined(item.durationMinutes) ?? null : null,
    intensity: normalized === "EXERCISE_PLAN" ? item.intensity || null : null,
    instructions: item.instructions.trim() || null,
    contentType: item.contentType || null,
    videoUrl: item.videoUrl.trim() || null,
    bodyText: item.bodyText.trim() || null,
    metadataJson: {},
    sortOrder: index,
  };
}

function mealAlternativePayload(alternative: ProgrammeMealAlternativeForm, index: number) {
  return {
    title: alternative.title.trim(),
    description: alternative.description.trim() || null,
    kcal: positiveNumberOrUndefined(alternative.kcal) ?? null,
    carbsG: positiveNumberOrUndefined(alternative.carbsG) ?? null,
    proteinG: positiveNumberOrUndefined(alternative.proteinG) ?? null,
    fatG: positiveNumberOrUndefined(alternative.fatG) ?? null,
    sortOrder: index,
  };
}

export function ProgrammeSharedPlansPanel({
  programmeId,
  planType,
  canManage,
}: {
  programmeId: string;
  planType: CarePlanProgrammePlanType;
  canManage: boolean;
}) {
  const normalizedPlanType = normalizePlanType(planType);
  const plansQuery = useQuery<CarePlanProgrammesData>(CARE_PLAN_PROGRAMMES_QUERY, {
    variables: { programmeId, planType: normalizedPlanType.toLowerCase() },
    fetchPolicy: "cache-and-network",
  });
  const plans = plansQuery.data?.carePlanProgrammes ?? [];
  const [editingPlan, setEditingPlan] = useState<CarePlanProgramme | null>(null);
  const [creating, setCreating] = useState(false);
  const [viewingPlan, setViewingPlan] = useState<CarePlanProgramme | null>(null);
  const [editorTab, setEditorTab] = useState<"details" | "items">("details");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [form, setForm] = useState<ProgrammePlanForm>(() => emptyPlanForm(normalizedPlanType));
  const [deletePlanId, setDeletePlanId] = useState<string | null>(null);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveStage, setSaveStage] = useState<string | null>(null);
  const initialFormSnapshot = useRef("");
  const [createPlan, createPlanState] = useMutation(CREATE_CARE_PLAN_PROGRAMME_MUTATION);
  const [updatePlan, updatePlanState] = useMutation(UPDATE_CARE_PLAN_PROGRAMME_MUTATION);
  const [deletePlan, deletePlanState] = useMutation(DELETE_CARE_PLAN_PROGRAMME_MUTATION);
  const [createAlternative, createAlternativeState] = useMutation(CREATE_MEAL_ALTERNATIVE_MUTATION);
  const [updateAlternative, updateAlternativeState] = useMutation(UPDATE_MEAL_ALTERNATIVE_MUTATION);
  const [deleteAlternative, deleteAlternativeState] = useMutation(DELETE_MEAL_ALTERNATIVE_MUTATION);
  const [createItem, createItemState] = useMutation(CREATE_CARE_PLAN_PROGRAMME_ITEM_MUTATION);
  const [updateItem, updateItemState] = useMutation(UPDATE_CARE_PLAN_PROGRAMME_ITEM_MUTATION);
  const [deleteItem, deleteItemState] = useMutation(DELETE_CARE_PLAN_PROGRAMME_ITEM_MUTATION);
  const saving =
    createPlanState.loading ||
    updatePlanState.loading ||
    deletePlanState.loading ||
    createAlternativeState.loading ||
    updateAlternativeState.loading ||
    deleteAlternativeState.loading ||
    createItemState.loading ||
    updateItemState.loading ||
    deleteItemState.loading;
  const isMeal = normalizedPlanType === "MEAL_PLAN";
  const isExercise = normalizedPlanType === "EXERCISE_PLAN";
  const Icon = isMeal ? Utensils : isExercise ? Dumbbell : ClipboardList;
  const activePlan = editingPlan;
  const selectedItem = form.items.find((item) => item.clientId === selectedItemId) ?? form.items[0];
  const scheduleDayMaximum = form.scheduleCadence === "weekly" ? 7 : 30;
  const valid =
    Boolean(form.title.trim()) &&
    (!form.monthNumber || (Number.isInteger(Number(form.monthNumber)) && Number(form.monthNumber) > 0)) &&
    (!form.sortOrder || (Number.isInteger(Number(form.sortOrder)) && Number(form.sortOrder) >= 0)) &&
    (!form.startsOnDay || (Number.isInteger(Number(form.startsOnDay)) && Number(form.startsOnDay) > 0)) &&
    (!form.endsOnDay || (Number.isInteger(Number(form.endsOnDay)) && Number(form.endsOnDay) > 0)) &&
    (!form.durationDays || (Number.isInteger(Number(form.durationDays)) && Number(form.durationDays) > 0)) &&
    (!form.startsOnDay || !form.endsOnDay || Number(form.endsOnDay) >= Number(form.startsOnDay)) &&
    !(form.durationDays && (form.startsOnDay || form.endsOnDay)) &&
    form.items.every((item) => {
      if (!item.title.trim()) return true;
      if (item.dayNumber && !(Number.isInteger(Number(item.dayNumber)) && Number(item.dayNumber) >= 1 && Number(item.dayNumber) <= scheduleDayMaximum)) return false;
      if (isExercise && item.durationMinutes && !(Number.isInteger(Number(item.durationMinutes)) && Number(item.durationMinutes) > 0)) return false;
      if (item.alternatives.some((alternative) => alternative.title.trim() &&
        [alternative.kcal, alternative.carbsG, alternative.proteinG, alternative.fatG]
          .some((value) => value && !(Number.isInteger(Number(value)) && Number(value) > 0)))) return false;
      return true;
    });

  function startCreate() {
    setError(null);
    setSaveMessage(null);
    setEditingPlan(null);
    setCreating(true);
    const nextForm = emptyPlanForm(normalizedPlanType);
    setForm(nextForm);
    initialFormSnapshot.current = JSON.stringify(nextForm);
    setEditorTab("details");
    setSelectedItemId(null);
    setConfirmDiscard(false);
  }

  function startEdit(plan: CarePlanProgramme) {
    setError(null);
    setSaveMessage(null);
    setCreating(false);
    setEditingPlan(plan);
    const nextForm = planFormFromPlan(plan);
    setForm(nextForm);
    initialFormSnapshot.current = JSON.stringify(nextForm);
    setEditorTab("details");
    setSelectedItemId(null);
    setConfirmDiscard(false);
  }

  function closeEditor(discardChanges = false) {
    if (saving && !discardChanges) return;
    const editorIsOpen = creating || Boolean(editingPlan);
    const hasUnsavedChanges = initialFormSnapshot.current !== JSON.stringify(form);
    if (!discardChanges && editorIsOpen && hasUnsavedChanges) {
      setConfirmDiscard(true);
      return;
    }
    setCreating(false);
    setEditingPlan(null);
    setDeleteItemId(null);
    setConfirmDiscard(false);
    setError(null);
  }

  function updateItemForm(clientId: string, updates: Partial<ProgrammePlanItemForm>) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.clientId === clientId ? { ...item, ...updates } : item,
      ),
    }));
  }

  function addItem() {
    const item = emptyPlanItem(normalizedPlanType, form.items.length);
    setForm((current) => ({ ...current, items: [...current.items, item] }));
    setSelectedItemId(item.clientId);
  }

  async function removeItem(item: ProgrammePlanItemForm) {
    if (!item.id) {
      setForm((current) => ({
        ...current,
        items: current.items.filter((candidate) => candidate.clientId !== item.clientId),
      }));
      return;
    }
    if (deleteItemId !== item.id) {
      setDeleteItemId(item.id);
      return;
    }
    setError(null);
    try {
      await deleteItem({ variables: { itemId: item.id } });
      setDeleteItemId(null);
      setForm((current) => ({
        ...current,
        items: current.items.filter((candidate) => candidate.clientId !== item.clientId),
      }));
      await plansQuery.refetch();
    } catch (err) {
      setError(mapError(err));
    }
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaveMessage(null);
    if (!valid) {
      setError("Add a title and check day or duration values before saving.");
      return;
    }
    try {
      const itemsToSave = form.items.filter((item) => item.title.trim());
      const savedItemIds = new Map<string, string>();
      setSaveStage("Saving plan details…");
      if (activePlan) {
        await updatePlan({
          variables: {
            carePlanProgrammeId: activePlan.id,
            data: planPayload(form, normalizedPlanType, false),
          },
        });
        for (const [index, item] of itemsToSave.entries()) {
          const data = itemPayload(item, normalizedPlanType, index);
          if (item.id) {
            const response = await updateItem({ variables: { itemId: item.id, data } });
            savedItemIds.set(item.clientId, response.data?.updateCarePlanProgrammeItem?.item?.id ?? item.id);
          } else {
            const response = await createItem({ variables: { carePlanProgrammeId: activePlan.id, data } });
            const savedId = response.data?.createCarePlanProgrammeItem?.item?.id;
            if (!savedId) throw new Error(`Could not save ${isMeal ? "meal" : isExercise ? "activity" : "step"} ${index + 1}.`);
            savedItemIds.set(item.clientId, savedId);
            setForm((current) => ({ ...current, items: current.items.map((currentItem) => currentItem.clientId === item.clientId ? { ...currentItem, id: savedId } : currentItem) }));
          }
        }
      } else {
        const response = await createPlan({
          variables: {
            programmeId,
            data: planPayload(form, normalizedPlanType, true),
          },
        });
        const savedPlan: CarePlanProgramme | null = response.data?.createCarePlanProgramme?.carePlanProgramme ?? null;
        if (!savedPlan) throw new Error("The plan was not returned after saving. Refresh the page before trying again.");
        savedPlan.items.forEach((savedItem: CarePlanProgramme["items"][number]) => {
          const formItem = itemsToSave[savedItem.sortOrder];
          if (formItem) savedItemIds.set(formItem.clientId, savedItem.id);
        });
        // If a later meal-alternative request fails, continue editing this saved plan rather than creating a duplicate.
        setEditingPlan(savedPlan);
        setCreating(false);
        setForm((current) => ({ ...current, items: current.items.map((item) => ({ ...item, id: savedItemIds.get(item.clientId) ?? item.id })) }));
      }

      setSaveStage(`Saving ${isMeal ? "meals" : isExercise ? "activities" : "steps"}…`);
      if (isMeal) {
        for (const item of itemsToSave) {
          const itemId = savedItemIds.get(item.clientId) ?? item.id;
          if (!itemId) continue;
          const keptAlternativeIds = new Set<string>();
          for (const [index, alternative] of item.alternatives.entries()) {
            if (!alternative.title.trim()) continue;
            setSaveStage(`Saving alternatives for ${item.title}…`);
            const data = mealAlternativePayload(alternative, index);
            if (alternative.id) {
              await updateAlternative({ variables: { alternativeId: alternative.id, data } });
              keptAlternativeIds.add(alternative.id);
            } else {
              const response = await createAlternative({ variables: { itemId, data } });
              const savedId = response.data?.createMealAlternative?.mealAlternative?.id;
              if (!savedId) throw new Error(`Could not save alternative ${index + 1} for ${item.title}.`);
              keptAlternativeIds.add(savedId);
              setForm((current) => ({
                ...current,
                items: current.items.map((currentItem) => currentItem.clientId === item.clientId
                  ? { ...currentItem, alternatives: currentItem.alternatives.map((currentAlternative) => currentAlternative.clientId === alternative.clientId ? { ...currentAlternative, id: savedId } : currentAlternative) }
                  : currentItem),
              }));
            }
          }
          const originalItem = activePlan?.items.find((candidate) => candidate.id === item.id);
          for (const oldAlternative of originalItem?.mealAlternatives ?? []) {
            if (!keptAlternativeIds.has(oldAlternative.id)) {
              await deleteAlternative({ variables: { alternativeId: oldAlternative.id } });
            }
          }
        }
      }
      setSaveStage("Refreshing plans…");
      closeEditor(true);
      await plansQuery.refetch();
      setSaveMessage(`${planTitleForType(normalizedPlanType).replace(/s$/, "")} saved successfully.`);
    } catch (err) {
      setError(mapError(err));
    } finally {
      setSaveStage(null);
    }
  }

  async function confirmDeletePlan(planId: string) {
    setError(null);
    try {
      await deletePlan({ variables: { carePlanProgrammeId: planId } });
      setDeletePlanId(null);
      if (editingPlan?.id === planId) closeEditor(true);
      await plansQuery.refetch();
    } catch (err) {
      setError(mapError(err));
    }
  }

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle icon={Icon} count={plans.length}>
          {planTitleForType(normalizedPlanType)}
        </PanelTitle>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={!canManage} onClick={startCreate}>
            <Plus className="size-4" />
            New plan
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            title="Refresh plans"
            aria-label="Refresh plans"
            onClick={() => void plansQuery.refetch()}
          >
            <RefreshCw className="size-4" />
          </Button>
        </div>
      </PanelHeader>
      <PanelBody className="space-y-4">
        {saveMessage ? (
          <p role="status" className="rounded-lg border border-success/30 bg-success/5 px-3 py-2 text-sm text-success">
            {saveMessage}
          </p>
        ) : null}
        {error && !creating && !editingPlan && !deletePlanId ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        {!canManage ? (
          <p className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-muted">
            Programme administrator access is required to manage shared plans.
          </p>
        ) : null}
        {creating || editingPlan ? (
          <section className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-white" aria-labelledby="programme-plan-editor-title">
            <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-8">
              <div className="flex min-w-0 items-center gap-3"><Button type="button" size="sm" variant="secondary" disabled={saving} onClick={() => closeEditor()}>Back</Button><div className="min-w-0"><h2 id="programme-plan-editor-title" className="truncate text-base font-semibold">{activePlan ? "Edit plan" : "Create plan"}</h2><p className="truncate text-xs text-muted">{planTitleForType(normalizedPlanType)}</p></div></div>
              <div className="flex items-center gap-3">
                {saving && saveStage ? <span role="status" className="hidden text-xs text-muted sm:inline">{saveStage}</span> : null}
                <Button type="submit" form={`${normalizedPlanType}-plan-editor`} size="sm" disabled={!canManage || saving || !valid} aria-busy={saving}>
                  {saving ? <RefreshCw className="size-4 animate-spin" /> : <Save className="size-4" />}
                  {saving ? "Saving…" : activePlan ? "Save changes" : "Create plan"}
                </Button>
              </div>
            </header>
            <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8"><div className="mx-auto w-full max-w-4xl">
            <form
              id={`${normalizedPlanType}-plan-editor`}
              onSubmit={(event) => void handleSave(event)}
              className="space-y-4"
            >
              {error ? (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              ) : null}
              {activePlan ? (
                <p className="text-xs text-warning">
                  Changes apply to all patients enrolled in this programme.
                </p>
              ) : (
                <div className="rounded-lg border border-border bg-background px-3 py-2">
                  <p className="text-sm text-text">
                    {isMeal
                      ? "Create a meal plan that patients on this programme will follow. Add individual meals as items."
                      : isExercise
                        ? "Create an exercise plan that patients on this programme will follow. Add individual activities as items."
                        : "Create a care plan with clinical steps or actions for patients on this programme."}
                  </p>
                </div>
              )}
              <div
                className="flex gap-2 border-b border-border pb-3"
                role="group"
                aria-label="Plan editor section"
              >
                <Button
                  type="button"
                  size="sm"
                  variant={editorTab === "details" ? "primary" : "secondary"}
                  aria-pressed={editorTab === "details"}
                  onClick={() => setEditorTab("details")}
                >
                  Plan details
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={editorTab === "items" ? "primary" : "secondary"}
                  aria-pressed={editorTab === "items"}
                  onClick={() => setEditorTab("items")}
                >
                  {isMeal ? "Meals" : isExercise ? "Activities" : "Steps"} ({form.items.filter((item) => item.title.trim()).length})
                </Button>
              </div>
              {!valid ? (
                <p role="status" className="text-xs text-muted">
                  {!form.title.trim()
                    ? "Enter a plan name before saving."
                    : "Check the month, schedule day, duration and nutrition values. Use whole numbers within the shown ranges."}
                </p>
              ) : null}
              <fieldset disabled={saving} className="min-w-0">
                {editorTab === "details" ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor={`${normalizedPlanType}-title`}>Plan name</Label>
                      <Input
                        id={`${normalizedPlanType}-title`}
                        value={form.title}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, title: event.target.value }))
                        }
                        placeholder={
                          isMeal
                            ? "e.g. Week 1 balanced diet plan"
                            : isExercise
                              ? "e.g. Daily walking routine"
                              : "e.g. Initial assessment and monitoring"
                        }
                      />
                      <p className="text-xs text-muted">
                        {isMeal
                          ? "A short name for this meal plan. Patients see this on their dashboard."
                          : isExercise
                            ? "A short name for this exercise plan. Patients see this on their dashboard."
                            : "A short name for this care plan. Patients see this on their dashboard."}
                      </p>
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor={`${normalizedPlanType}-description`}>Description</Label>
                      <Textarea
                        id={`${normalizedPlanType}-description`}
                        value={form.description}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, description: event.target.value }))
                        }
                        placeholder={
                          isMeal
                            ? "e.g. A low-glycaemic meal plan to stabilise blood sugar during the first week"
                            : isExercise
                              ? "e.g. Light daily activity to build a consistent routine"
                              : "e.g. Outlines the clinical steps for the first month of the programme"
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${normalizedPlanType}-phase`}>Phase label <span className="font-normal text-muted">(optional)</span></Label>
                      <Input id={`${normalizedPlanType}-phase`} value={form.phaseLabel} onChange={(event) => setForm((current) => ({ ...current, phaseLabel: event.target.value }))} placeholder="e.g. Getting started" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${normalizedPlanType}-month`}>Programme month <span className="font-normal text-muted">(optional)</span></Label>
                      <Input id={`${normalizedPlanType}-month`} type="number" min={1} step={1} value={form.monthNumber} onChange={(event) => setForm((current) => ({ ...current, monthNumber: event.target.value }))} placeholder="e.g. 1" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${normalizedPlanType}-cadence`}>Schedule cadence</Label>
                      <Select id={`${normalizedPlanType}-cadence`} value={form.scheduleCadence} options={scheduleCadenceOptions} onChange={(event) => setForm((current) => ({ ...current, scheduleCadence: event.target.value as ProgrammePlanForm["scheduleCadence"] }))} />
                      <p className="text-xs text-muted">Controls how item schedule days repeat.</p>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${normalizedPlanType}-sort`}>Display order</Label>
                      <Input id={`${normalizedPlanType}-sort`} type="number" min={0} step={1} value={form.sortOrder} onChange={(event) => setForm((current) => ({ ...current, sortOrder: event.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${normalizedPlanType}-starts`}>
                        Start day <span className="font-normal text-muted">(optional)</span>
                      </Label>
                      <Input
                        id={`${normalizedPlanType}-starts`}
                        type="number"
                        min={1}
                        value={form.startsOnDay}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, startsOnDay: event.target.value }))
                        }
                        placeholder="e.g. 1"
                      />
                      <p className="text-xs text-muted">
                        Which programme day this plan begins on.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${normalizedPlanType}-ends`}>
                        End day <span className="font-normal text-muted">(optional)</span>
                      </Label>
                      <Input
                        id={`${normalizedPlanType}-ends`}
                        type="number"
                        min={1}
                        value={form.endsOnDay}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, endsOnDay: event.target.value }))
                        }
                        placeholder="e.g. 7"
                      />
                      <p className="text-xs text-muted">
                        Which programme day this plan ends on. Leave blank for ongoing plans.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${normalizedPlanType}-duration`}>
                        Duration (days) <span className="font-normal text-muted">(optional)</span>
                      </Label>
                      <Input
                        id={`${normalizedPlanType}-duration`}
                        type="number"
                        min={1}
                        value={form.durationDays}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, durationDays: event.target.value }))
                        }
                        placeholder="e.g. 7"
                      />
                      <p className="text-xs text-muted">
                        How many days this plan runs for. Use this or start/end days, not both.
                      </p>
                    </div>
                    <div className="space-y-1.5 md:col-span-2">
                      <Label htmlFor={`${normalizedPlanType}-instructions`}>
                        Instructions for the patient <span className="font-normal text-muted">(optional)</span>
                      </Label>
                      <Textarea
                        id={`${normalizedPlanType}-instructions`}
                        value={form.instructions}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, instructions: event.target.value }))
                        }
                        placeholder={
                          isMeal
                            ? "e.g. Drink at least 2 litres of water daily. Avoid sugary drinks between meals."
                            : isExercise
                              ? "e.g. Warm up for 5 minutes before each session. Stop if you feel dizzy."
                              : "e.g. Complete each step in order. Contact your care team if anything is unclear."
                        }
                      />
                      <p className="text-xs text-muted">
                        General guidance shown to the patient alongside this plan.
                      </p>
                    </div>
                  </div>
                ) : null}
                {editorTab === "items" ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-text">
                          {isMeal ? "Meals" : isExercise ? "Activities" : "Steps"}
                        </p>
                        <p className="text-xs text-muted">
                          {isMeal
                            ? "Add individual meals the patient should eat as part of this plan."
                            : isExercise
                              ? "Add individual exercises or activities the patient should do."
                              : "Add individual steps or actions the patient should follow."}
                        </p>
                      </div>
                      <Button type="button" size="sm" variant="secondary" onClick={addItem}>
                        <Plus className="size-4" />
                        {isMeal ? "Add meal" : isExercise ? "Add activity" : "Add step"}
                      </Button>
                    </div>
                    {form.items.length > 0 ? (
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" role="group" aria-label={`${isMeal ? "Meals" : isExercise ? "Activities" : "Steps"} in this plan`}>
                        {form.items.map((item, index) => {
                          const isSelected = item.clientId === selectedItem?.clientId;
                          return (
                            <button
                              key={item.clientId}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => setSelectedItemId(item.clientId)}
                              className={`flex min-h-16 items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${isSelected ? "border-primary bg-primary/5" : "border-border bg-surface hover:bg-background"}`}
                            >
                              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${item.title.trim() ? "bg-success/10 text-success" : "bg-background text-muted"}`}>
                                {item.title.trim() ? <CheckCircle2 className="size-4" /> : index + 1}
                              </span>
                              <span className="min-w-0">
                                <span className="block text-[11px] uppercase tracking-wide text-muted">{isMeal ? "Meal" : isExercise ? "Activity" : "Step"} {index + 1}</span>
                                <span className="block truncate text-sm font-medium text-text">{item.title.trim() || "Add a title"}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-border bg-background px-4 py-6 text-center">
                        <p className="text-sm font-medium text-text">No {isMeal ? "meals" : isExercise ? "activities" : "steps"} added yet</p>
                        <p className="mt-1 text-xs text-muted">Add the first one to build the plan patients will follow.</p>
                        <Button type="button" size="sm" variant="secondary" className="mt-3" onClick={addItem}>
                          <Plus className="size-4" /> Add {isMeal ? "meal" : isExercise ? "activity" : "step"}
                        </Button>
                      </div>
                    )}
                    {form.items
                      .filter((item) => item.clientId === selectedItem?.clientId)
                      .map((item) => (
                        <div key={item.clientId} className="space-y-3 border-t border-border pt-3">
                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="space-y-1.5 md:col-span-2">
                              <Label htmlFor={`${item.clientId}-title`}>
                                {isExercise ? "Activity name" : isMeal ? "Meal name" : "Step title"}
                              </Label>
                              <Input
                                id={`${item.clientId}-title`}
                                value={item.title}
                                onChange={(event) =>
                                  updateItemForm(item.clientId, { title: event.target.value })
                                }
                                placeholder={
                                  isMeal
                                    ? "e.g. Oatmeal with fruit"
                                    : isExercise
                                      ? "e.g. Morning walk"
                                      : "e.g. Take fasting blood glucose reading"
                                }
                              />
                            </div>
                            {isMeal ? (
                              <div className="space-y-1.5">
                                <Label htmlFor={`${item.clientId}-meal-type`}>Meal type</Label>
                                <Select
                                  id={`${item.clientId}-meal-type`}
                                  value={item.mealType}
                                  options={mealTypeOptions}
                                  onChange={(event) =>
                                    updateItemForm(item.clientId, { mealType: event.target.value })
                                  }
                                />
                                <p className="text-xs text-muted">Which meal of the day this is for.</p>
                              </div>
                            ) : null}
                            {isExercise ? (
                              <>
                                <div className="space-y-1.5">
                                  <Label htmlFor={`${item.clientId}-duration`}>
                                    Duration (minutes)
                                  </Label>
                                  <Input
                                    id={`${item.clientId}-duration`}
                                    type="number"
                                    min={1}
                                    value={item.durationMinutes}
                                    onChange={(event) =>
                                      updateItemForm(item.clientId, {
                                        durationMinutes: event.target.value,
                                      })
                                    }
                                    placeholder="e.g. 30"
                                  />
                                  <p className="text-xs text-muted">How long the activity should last.</p>
                                </div>
                                <div className="space-y-1.5">
                                  <Label htmlFor={`${item.clientId}-intensity`}>Intensity</Label>
                                  <Select
                                    id={`${item.clientId}-intensity`}
                                    value={item.intensity}
                                    options={exerciseIntensityOptions}
                                    onChange={(event) =>
                                      updateItemForm(item.clientId, {
                                        intensity: event.target.value,
                                      })
                                    }
                                  />
                                  <p className="text-xs text-muted">How strenuous the activity is.</p>
                                </div>
                              </>
                            ) : null}
                            <div className="space-y-1.5">
                              <Label htmlFor={`${item.clientId}-day`}>
                                Schedule day <span className="font-normal text-muted">(optional)</span>
                              </Label>
                              <Input
                                id={`${item.clientId}-day`}
                                type="number"
                                min={1}
                                value={item.dayNumber}
                                onChange={(event) =>
                                  updateItemForm(item.clientId, { dayNumber: event.target.value })
                                }
                                max={scheduleDayMaximum}
                                step={1}
                                placeholder={form.scheduleCadence === "weekly" ? "1 = Monday" : "1-30"}
                              />
                              <p className="text-xs text-muted">
                                {form.scheduleCadence === "weekly"
                                  ? "Day of week: 1 = Monday through 7 = Sunday. Leave blank for every day."
                                  : "Day of month: 1-30. Leave blank for every day of the month."}
                              </p>
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor={`${item.clientId}-time`}>
                                Time of day <span className="font-normal text-muted">(optional)</span>
                              </Label>
                              <Input
                                id={`${item.clientId}-time`}
                                type="time"
                                value={item.timeOfDay}
                                onChange={(event) =>
                                  updateItemForm(item.clientId, { timeOfDay: event.target.value })
                                }
                              />
                              <p className="text-xs text-muted">
                                {isMeal
                                  ? "Suggested time for this meal."
                                  : isExercise
                                    ? "Suggested time for this activity."
                                    : "Suggested time for this step."}
                              </p>
                            </div>
                            <div className="space-y-1.5 md:col-span-2">
                              <Label htmlFor={`${item.clientId}-instructions`}>
                                {isMeal ? "Preparation or dietary notes" : isExercise ? "How to do this activity" : "Instructions"}
                                {" "}<span className="font-normal text-muted">(optional)</span>
                              </Label>
                              <Textarea
                                id={`${item.clientId}-instructions`}
                                value={item.instructions}
                                onChange={(event) =>
                                  updateItemForm(item.clientId, {
                                    instructions: event.target.value,
                                  })
                                }
                                placeholder={
                                  isMeal
                                    ? "e.g. Use whole oats, not instant. Add berries for fibre."
                                    : isExercise
                                      ? "e.g. Walk at a brisk pace. Use flat terrain if available."
                                      : "e.g. Record the reading in the app before breakfast."
                                }
                              />
                            </div>
                            <div className="space-y-1.5 md:col-span-2">
                              <Label htmlFor={`${item.clientId}-content-type`}>Patient content</Label>
                              <Select
                                id={`${item.clientId}-content-type`}
                                value={item.contentType}
                                options={planContentTypeOptions}
                                onChange={(event) => updateItemForm(item.clientId, { contentType: event.target.value as ProgrammePlanItemForm["contentType"] })}
                              />
                            </div>
                            {item.contentType === "video" || item.contentType === "both" ? (
                              <div className="space-y-1.5 md:col-span-2">
                                <Label htmlFor={`${item.clientId}-video-url`}>Video URL</Label>
                                <Input id={`${item.clientId}-video-url`} type="url" value={item.videoUrl} onChange={(event) => updateItemForm(item.clientId, { videoUrl: event.target.value })} placeholder="https://" />
                              </div>
                            ) : null}
                            {item.contentType === "text" || item.contentType === "both" ? (
                              <div className="space-y-1.5 md:col-span-2">
                                <Label htmlFor={`${item.clientId}-body-text`}>Patient-facing content</Label>
                                <Textarea id={`${item.clientId}-body-text`} value={item.bodyText} onChange={(event) => updateItemForm(item.clientId, { bodyText: event.target.value })} placeholder="Write the approved education or instructions shown to the patient." />
                              </div>
                            ) : null}
                          </div>
                          {isMeal ? (
                            <div className="space-y-3 rounded-lg border border-border bg-background p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-sm font-semibold text-text">Meal alternatives</p>
                                  <p className="text-xs text-muted">Optional substitutes with nutritional values.</p>
                                </div>
                                <Button type="button" size="sm" variant="secondary" disabled={saving} onClick={() => updateItemForm(item.clientId, { alternatives: [...item.alternatives, emptyMealAlternative(item.alternatives.length)] })}>
                                  <Plus className="size-4" /> Add alternative
                                </Button>
                              </div>
                              {item.alternatives.map((alternative, alternativeIndex) => (
                                <div key={alternative.clientId} className="grid gap-3 border-t border-border pt-3 md:grid-cols-2">
                                  <div className="space-y-1.5 md:col-span-2">
                                    <Label htmlFor={`${alternative.clientId}-title`}>Alternative name</Label>
                                    <Input id={`${alternative.clientId}-title`} value={alternative.title} onChange={(event) => updateItemForm(item.clientId, { alternatives: item.alternatives.map((candidate) => candidate.clientId === alternative.clientId ? { ...candidate, title: event.target.value } : candidate) })} placeholder="e.g. Unsweetened yoghurt with nuts" />
                                  </div>
                                  <div className="space-y-1.5 md:col-span-2">
                                    <Label htmlFor={`${alternative.clientId}-description`}>Description</Label>
                                    <Textarea id={`${alternative.clientId}-description`} value={alternative.description} onChange={(event) => updateItemForm(item.clientId, { alternatives: item.alternatives.map((candidate) => candidate.clientId === alternative.clientId ? { ...candidate, description: event.target.value } : candidate) })} />
                                  </div>
                                  {(["kcal", "carbsG", "proteinG", "fatG"] as const).map((field) => (
                                    <div key={field} className="space-y-1.5">
                                      <Label htmlFor={`${alternative.clientId}-${field}`}>{field === "kcal" ? "Energy (kcal)" : field === "carbsG" ? "Carbohydrate (g)" : field === "proteinG" ? "Protein (g)" : "Fat (g)"}</Label>
                                      <Input id={`${alternative.clientId}-${field}`} type="number" min={1} step={1} value={alternative[field]} onChange={(event) => updateItemForm(item.clientId, { alternatives: item.alternatives.map((candidate) => candidate.clientId === alternative.clientId ? { ...candidate, [field]: event.target.value } : candidate) })} />
                                    </div>
                                  ))}
                                  <div className="flex justify-end md:col-span-2">
                                    <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => updateItemForm(item.clientId, { alternatives: item.alternatives.filter((candidate) => candidate.clientId !== alternative.clientId) })}>
                                      <Trash2 className="size-4" /> Remove alternative {alternativeIndex + 1}
                                    </Button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : null}
                          <div className="flex justify-between gap-2">
                            <p className="text-xs text-muted">
                              {isMeal ? "Meal" : isExercise ? "Activity" : "Step"}{" "}
                              {form.items.findIndex(
                                (candidate) => candidate.clientId === item.clientId,
                              ) + 1}{" "}
                              of {form.items.length}
                            </p>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={saving}
                              onClick={() => void removeItem(item)}
                            >
                              <Trash2 className="size-4" />
                              {deleteItemId === item.id ? "Confirm delete" : "Delete"}
                            </Button>
                          </div>
                        </div>
                      ))}
                  </div>
                ) : null}
              </fieldset>
              </form>
            </div></main>
          </section>
        ) : null}
        {plansQuery.error ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p role="alert" className="text-sm text-danger">{mapError(plansQuery.error)}</p>
            <Button type="button" size="sm" variant="secondary" disabled={plansQuery.loading} onClick={() => void plansQuery.refetch()}><RefreshCw className="size-4" /> Try again</Button>
          </div>
        ) : plans.length === 0 ? (
          <PanelEmpty className="rounded-lg border border-dashed border-border">
            {plansQuery.loading
              ? "Loading plans..."
              : `No ${planTitleForType(normalizedPlanType).toLowerCase()} configured yet.`}
          </PanelEmpty>
        ) : (
          <div className="divide-y divide-border">
            {plans.map((plan) => (
              <div key={plan.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-semibold text-text">{plan.title}</p>
                  <p className="mt-1 text-xs text-muted">
                    {plan.phaseLabel ? `${plan.phaseLabel} | ` : ""}
                    {plan.monthNumber ? `Month ${plan.monthNumber} | ` : ""}
                    {titleCase(plan.scheduleCadence)} schedule |{" "}
                    {plan.startsOnDay ? `Day ${plan.startsOnDay}` : "No start day"}
                    {plan.endsOnDay ? ` - ${plan.endsOnDay}` : ""}
                    {plan.durationDays ? ` | ${plan.durationDays} days` : ""}
                    {` | ${plan.items.length} item(s)`}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    title="View plan"
                    aria-label={`View ${plan.title}`}
                    onClick={() => setViewingPlan(plan)}
                  >
                    <Eye className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    title="Edit plan"
                    aria-label={`Edit ${plan.title}`}
                    disabled={!canManage || saving}
                    onClick={() => startEdit(plan)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    title="Delete plan"
                    aria-label={`Delete ${plan.title}`}
                    disabled={!canManage || saving}
                    onClick={() => {
                      setError(null);
                      setDeletePlanId(plan.id);
                    }}
                  >
                    <Trash2 className="size-4 text-danger" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </PanelBody>
      {confirmDiscard ? (
        <DetailModal
          title="Discard unsaved changes?"
          subtitle="Your changes to this plan have not been saved."
          onClose={() => setConfirmDiscard(false)}
          className="sm:max-w-md"
          footer={
            <div className="flex w-full justify-end gap-2">
              <Button type="button" size="sm" variant="secondary" onClick={() => setConfirmDiscard(false)}>
                Keep editing
              </Button>
              <Button type="button" size="sm" variant="danger" onClick={() => closeEditor(true)}>
                Discard changes
              </Button>
            </div>
          }
        >
          <p className="text-sm text-muted">If you leave now, the changes you made in this form will be lost.</p>
        </DetailModal>
      ) : null}
      {viewingPlan ? (
        <DetailModal
          title={viewingPlan.title}
          subtitle={planTitleForType(normalizedPlanType)}
          onClose={() => setViewingPlan(null)}
          footer={
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setViewingPlan(null)}
            >
              Close
            </Button>
          }
        >
          <div className="space-y-4">
            <p className="text-xs text-muted">
              {viewingPlan.phaseLabel ? `${viewingPlan.phaseLabel} | ` : ""}
              {viewingPlan.monthNumber ? `Month ${viewingPlan.monthNumber} | ` : ""}
              {titleCase(viewingPlan.scheduleCadence)} schedule
            </p>
            {viewingPlan.description ? (
              <p className="whitespace-pre-wrap break-words text-sm text-muted">
                {viewingPlan.description}
              </p>
            ) : null}
            {viewingPlan.instructions ? (
              <p className="whitespace-pre-wrap break-words text-sm text-text">
                {viewingPlan.instructions}
              </p>
            ) : null}
            <ul className="divide-y divide-border">
              {viewingPlan.items.map((item) => (
                <li key={item.id} className="py-3">
                  <p className="break-words text-sm font-semibold">{item.title}</p>
                  <p className="mt-1 text-xs text-muted">
                    {item.dayNumber ? `Day ${item.dayNumber}` : "Any day"}
                    {item.timeOfDay ? ` | ${item.timeOfDay}` : ""}
                    {item.mealType ? ` | ${titleCase(item.mealType)}` : ""}
                    {item.exerciseType ? ` | ${titleCase(item.exerciseType)}` : ""}
                    {item.durationMinutes ? ` | ${item.durationMinutes} min` : ""}
                    {item.intensity ? ` | ${titleCase(item.intensity)}` : ""}
                  </p>
                  {item.instructions ? (
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted">
                      {item.instructions}
                    </p>
                  ) : null}
                  {item.bodyText ? <p className="mt-2 whitespace-pre-wrap break-words text-sm text-text">{item.bodyText}</p> : null}
                  {item.videoUrl ? <a className="mt-2 inline-block break-all text-sm text-primary underline" href={item.videoUrl} target="_blank" rel="noreferrer">Open video resource</a> : null}
                  {item.mealAlternatives?.length ? (
                    <div className="mt-3 space-y-2 rounded-md bg-background p-3">
                      <p className="text-xs font-semibold text-text">Meal alternatives</p>
                      {item.mealAlternatives.map((alternative) => (
                        <div key={alternative.id} className="text-xs text-muted">
                          <p className="font-medium text-text">{alternative.title}</p>
                          {alternative.description ? <p>{alternative.description}</p> : null}
                          <p>{[
                            alternative.kcal ? `${alternative.kcal} kcal` : null,
                            alternative.carbsG ? `${alternative.carbsG} g carbohydrate` : null,
                            alternative.proteinG ? `${alternative.proteinG} g protein` : null,
                            alternative.fatG ? `${alternative.fatG} g fat` : null,
                          ].filter(Boolean).join(" | ")}</p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </DetailModal>
      ) : null}
      {deletePlanId ? (
        <DetailModal
          title="Delete plan"
          subtitle={plans.find((plan) => plan.id === deletePlanId)?.title}
          onClose={() => {
            if (!saving) setDeletePlanId(null);
          }}
          className="sm:max-w-lg"
        >
          {error ? (
            <p role="alert" className="mb-3 text-sm text-danger">
              {error}
            </p>
          ) : null}
          <p className="text-sm text-muted">
            This plan and all its items will be removed for every patient in the programme.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={saving}
              onClick={() => setDeletePlanId(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={() => void confirmDeletePlan(deletePlanId)}
            >
              <Trash2 className="size-4" />
              {saving ? "Deleting..." : "Delete plan"}
            </Button>
          </div>
        </DetailModal>
      ) : null}
    </Panel>
  );
}



