"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@apollo/client";
import { CheckCircle, AlertCircle, Send, ClipboardList, Plus, ChevronRight, Globe } from "lucide-react";
import {
  ACTIVE_PCQ_TEMPLATE_VERSION_QUERY,
  CONSULTATION_TYPE_OPTIONS,
  CREATE_PCQ_TEMPLATE_MUTATION,
  DEFAULT_CONSULTATION_TYPE,
  MY_PCQ_QUESTION_CONTRIBUTIONS_QUERY,
  PCQ_QUESTION_TYPE_OPTIONS,
  PCQ_TEMPLATES_QUERY,
  SUBMIT_PCQ_QUESTION_CONTRIBUTION_MUTATION,
} from "@/lib/consultant/pcq-graphql";
import { getGraphQLErrorMessage } from "@/features/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";
import { DetailModal } from "@/components/ui/detail-modal";

function formatLabel(value: string | null | undefined) {
  if (!value) return "Unknown";
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function needsOptionsFor(type: string) {
  return type === "single_select" || type === "multi_select";
}

type AlertState = { type: "success" | "error"; message: string } | null;

function parseOptions(raw: string[] | string | null | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try { return JSON.parse(raw) as string[]; } catch { return []; }
}

type PCQTemplate = {
  id: string;
  name: string;
  consultationType: string;
  status: string;
  isBaseline: boolean;
  specialtyId: string | null;
  isGlobal: boolean;
};

type PCQTemplateVersion = {
  id: string;
  versionNumber: number;
  isCurrent: boolean;
  publishedAt: string | null;
  template: PCQTemplate;
  questions: {
    id: string;
    questionText: string;
    questionType: string;
    isRequired: boolean;
    order: number;
    options: string[] | string | null;
  }[];
};

type Contribution = {
  id: string;
  status: string;
  consultationType: string;
  questionText: string;
  questionType: string;
  isRequired: boolean;
  order: number | null;
  options: string[] | null;
  adminNote: string | null;
  appliedQuestionId: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

function InlineAlert({ alert, onDismiss }: { alert: AlertState; onDismiss: () => void }) {
  if (!alert) return null;
  const isError = alert.type === "error";
  return (
    <div className={cn(
      "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm",
      isError ? "border-danger/30 bg-danger/5 text-danger" : "border-success/30 bg-success/5 text-success",
    )}>
      {isError ? <AlertCircle className="mt-0.5 size-4 shrink-0" /> : <CheckCircle className="mt-0.5 size-4 shrink-0" />}
      <p className="flex-1">{alert.message}</p>
      <button type="button" onClick={onDismiss} className="shrink-0 opacity-60 hover:opacity-100">✕</button>
    </div>
  );
}

// ─── Active Template View ─────────────────────────────────

export function ActiveTemplateView({ consultationType }: { consultationType: string }) {
  const { data, loading, error, refetch } = useQuery<{ activePcqTemplateVersion: PCQTemplateVersion | null }>(
    ACTIVE_PCQ_TEMPLATE_VERSION_QUERY,
    { variables: { consultationType }, fetchPolicy: "cache-and-network" },
  );

  const version = data?.activePcqTemplateVersion;
  const template = version?.template ?? null;

  if (error) {
    return <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"><span>Could not load the baseline template.</span><Button type="button" variant="secondary" size="sm" onClick={() => void refetch()}>Retry</Button></div>;
  }

  if (loading && !template) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-14 rounded-xl bg-surface animate-pulse" />
        ))}
      </div>
    );
  }

  if (!template) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-10 text-center">
        <ClipboardList className="size-8 text-muted" />
        <p className="text-sm text-muted">No baseline template has been published for this consultation type.</p>
      </div>
    );
  }

  const sortedQuestions = version ? [...version.questions].sort((a, b) => a.order - b.order) : [];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white px-5 py-4 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-text">{template.name}</p>
            <p className="text-xs text-muted capitalize">{template.consultationType.replace(/_/g, " ")} · {template.status}</p>
          </div>
          <div className="flex gap-1.5">
            {template.isGlobal ? <Badge variant="primary">Global</Badge> : null}
            <Badge variant="secondary">{template.status}</Badge>
          </div>
        </div>
      </div>

      {version ? (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            Version {version.versionNumber} · {sortedQuestions.length} question{sortedQuestions.length !== 1 ? "s" : ""}
          </p>
          <div className="space-y-2">
            {sortedQuestions.map((q, idx) => (
              <div key={q.id} className="flex items-start gap-3 rounded-xl bg-white px-4 py-3">
                <span className="mt-0.5 text-xs font-bold text-muted">{idx + 1}.</span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-text">{q.questionText}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-background px-2 py-0.5 text-xs text-muted border border-border capitalize">
                      {q.questionType}
                    </span>
                    {q.isRequired ? <Badge variant="primary">Required</Badge> : null}
                    {parseOptions(q.options).map((opt) => (
                      <span key={opt} className="rounded-full bg-primary/8 px-2 py-0.5 text-xs text-primary">{opt}</span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted">No published version yet.</p>
      )}
    </div>
  );
}

// ─── Contribution Form ────────────────────────────────────

const BLANK_FORM = {
  consultationType: DEFAULT_CONSULTATION_TYPE,
  questionText: "",
  questionType: "text",
  isRequired: false,
  optionsCsv: "",
};

export function ContributionForm({ consultationType = DEFAULT_CONSULTATION_TYPE }: { consultationType?: string }) {
  const [alert, setAlert] = useState<AlertState>(null);
  const [form, setForm] = useState({ ...BLANK_FORM, consultationType });
  const [submit, { loading }] = useMutation(SUBMIT_PCQ_QUESTION_CONTRIBUTION_MUTATION);

  const needsOptions = needsOptionsFor(form.questionType);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setAlert(null);
    try {
      const options = needsOptions
        ? form.optionsCsv.split(",").map((s) => s.trim()).filter(Boolean)
        : null;
      await submit({
        variables: {
          data: {
            consultationType: form.consultationType,
            questionText: form.questionText,
            questionType: form.questionType,
            isRequired: form.isRequired,
            options,
          },
        },
        refetchQueries: [MY_PCQ_QUESTION_CONTRIBUTIONS_QUERY],
      });
      setAlert({ type: "success", message: "Contribution submitted for admin review." });
      setForm({ ...BLANK_FORM, consultationType });
    } catch (error) {
      setAlert({ type: "error", message: getGraphQLErrorMessage(error, "Failed to submit contribution. Please try again.") });
    }
  }

  return (
    <div className="rounded-2xl bg-white p-6 space-y-5">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-text">Suggest a baseline question</p>
        <p className="text-xs text-muted">
          Submit a question for admin review. Approved questions may be added to the active template.
        </p>
      </div>
      <InlineAlert alert={alert} onDismiss={() => setAlert(null)} />
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="cType">Consultation type</Label>
          <select
            id="cType"
            className="flex h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            value={form.consultationType}
            onChange={(e) => setForm((p) => ({ ...p, consultationType: e.target.value }))}
          >
            {CONSULTATION_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="qText">Question text <span className="text-danger">*</span></Label>
          <Input
            id="qText"
            placeholder="e.g. How long have you had this condition?"
            value={form.questionText}
            onChange={(e) => setForm((p) => ({ ...p, questionText: e.target.value }))}
            required
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="qType">Answer type</Label>
            <select
              id="qType"
              className="flex h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              value={form.questionType}
              onChange={(e) => setForm((p) => ({ ...p, questionType: e.target.value, optionsCsv: "" }))}
            >
              {PCQ_QUESTION_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>

          {needsOptions ? (
            <div className="space-y-2">
              <Label htmlFor="qOptions">Options (comma-separated) <span className="text-danger">*</span></Label>
              <Input
                id="qOptions"
                placeholder="e.g. Yes, No, Sometimes"
                value={form.optionsCsv}
                onChange={(e) => setForm((p) => ({ ...p, optionsCsv: e.target.value }))}
                required={needsOptions}
              />
            </div>
          ) : null}
        </div>

        <label className="flex items-center gap-2 text-sm text-text cursor-pointer">
          <input
            type="checkbox"
            checked={form.isRequired}
            onChange={(e) => setForm((p) => ({ ...p, isRequired: e.target.checked }))}
          />
          Mark as required
        </label>

        <Button type="submit" variant="primary" disabled={loading}>
          <Send className="size-4" />
          {loading ? "Submitting..." : "Submit Contribution"}
        </Button>
      </form>
    </div>
  );
}

// ─── My Contributions List ────────────────────────────────

const STATUS_TABS = ["all", "pending", "approved", "rejected"] as const;
type StatusTab = (typeof STATUS_TABS)[number];

const STATUS_VARIANT: Record<string, "primary" | "secondary" | "success" | "danger" | "warning"> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
};

export function MyContributions() {
  const [statusFilter, setStatusFilter] = useState<StatusTab>("all");

  const { data, loading, error, refetch } = useQuery<{ pcqQuestionContributions: Contribution[] }>(
    MY_PCQ_QUESTION_CONTRIBUTIONS_QUERY,
    {
      variables: { status: statusFilter === "all" ? undefined : statusFilter },
      fetchPolicy: "cache-and-network",
    },
  );

  const contributions = data?.pcqQuestionContributions ?? [];

  return (
    <div className="space-y-4">
      {error ? <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"><span>Contribution history could not be loaded.</span><Button type="button" variant="secondary" size="sm" onClick={() => void refetch()}>Retry</Button></div> : null}
      {/* Status tabs */}
      <div className="flex w-fit gap-1 rounded-xl bg-slate-100 p-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition",
              statusFilter === tab
                ? "bg-white text-primary"
                : "text-slate-600 hover:bg-white/70 hover:text-slate-900",
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading && contributions.length === 0 ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-surface animate-pulse" />
          ))}
        </div>
      ) : error ? null : contributions.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-10 text-center">
          <ClipboardList className="size-8 text-muted" />
          <p className="text-sm text-muted">
            {statusFilter === "all"
              ? "You haven't submitted any question contributions yet."
              : `No ${statusFilter} contributions.`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {contributions.map((c) => (
            <div key={c.id} className="rounded-xl bg-white px-4 py-3.5 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-medium text-text">{c.questionText}</p>
                <Badge variant={STATUS_VARIANT[c.status] ?? "secondary"} className="capitalize shrink-0">
                  {c.status}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="rounded-full bg-background px-2 py-0.5 text-xs text-muted border border-border capitalize">
                  {c.consultationType.replace(/_/g, " ")}
                </span>
                <span className="rounded-full bg-background px-2 py-0.5 text-xs text-muted border border-border capitalize">
                  {c.questionType}
                </span>
                {c.isRequired ? <Badge variant="primary">Required</Badge> : null}
                {parseOptions(c.options).map((opt) => (
                  <span key={opt} className="rounded-full bg-primary/8 px-2 py-0.5 text-xs text-primary">{opt}</span>
                ))}
              </div>
              {c.adminNote ? (
                <p className="text-xs text-muted italic">Admin note: {c.adminNote}</p>
              ) : null}
              {c.appliedQuestionId ? (
                <p className="text-xs text-success">Applied to active template.</p>
              ) : null}
              <p className="text-xs text-muted">
                Submitted {new Date(c.createdAt).toLocaleDateString()}
                {c.reviewedAt ? ` · Reviewed ${new Date(c.reviewedAt).toLocaleDateString()}` : ""}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── My Templates (supplemental) ──────────────────────────

type TemplateListItem = {
  id: string;
  name: string;
  consultationType: string;
  status: string;
  isBaseline: boolean;
  specialtyId: string | null;
  isGlobal: boolean;
  versions: { id: string; isCurrent: boolean }[];
};

const TEMPLATE_STATUS_VARIANT: Record<string, "primary" | "secondary" | "success" | "danger" | "warning"> = {
  draft: "secondary",
  active: "success",
  archived: "warning",
};

function CreateTemplateForm({ onCreated }: { onCreated: (alert: AlertState) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [consultationType, setConsultationType] = useState(DEFAULT_CONSULTATION_TYPE);
  const [create, { loading }] = useMutation(CREATE_PCQ_TEMPLATE_MUTATION);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      const result = await create({
        variables: { name, consultationType },
        refetchQueries: [PCQ_TEMPLATES_QUERY],
      });
      const id = result.data?.createPcqTemplate?.template?.id;
      if (id) {
        router.push(`/consultant/pcq/${id}`);
      } else {
        onCreated({ type: "success", message: "Template created." });
        setOpen(false);
        setName("");
      }
    } catch (error) {
      onCreated({ type: "error", message: getGraphQLErrorMessage(error, "Unable to create template.") });
    }
  }

  if (!open) {
    return (
      <Button type="button" variant="primary" onClick={() => setOpen(true)}>
        <Plus className="size-4" />
        New Supplemental Template
      </Button>
    );
  }

  return (
    <DetailModal title="New supplemental template" subtitle="Create a tenant-wide follow-up questionnaire." onClose={() => setOpen(false)} className="sm:max-w-xl">
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="tpl-name">Name <span className="text-danger">*</span></Label>
          <Input
            id="tpl-name"
            placeholder="e.g. Neuropathy follow-up"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="tpl-type">Consultation type</Label>
          <select
            id="tpl-type"
            className="flex h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-text outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            value={consultationType}
            onChange={(e) => setConsultationType(e.target.value)}
          >
            {CONSULTATION_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={loading}>
          {loading ? "Creating…" : "Create & open builder"}
        </Button>
        <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
    </DetailModal>
  );
}

function MyTemplates() {
  const [alert, setAlert] = useState<AlertState>(null);
  const { data, loading, error, refetch } = useQuery<{ pcqTemplates: TemplateListItem[] }>(
    PCQ_TEMPLATES_QUERY,
    { fetchPolicy: "cache-and-network" },
  );

  const templates = (data?.pcqTemplates ?? []).filter((template) => !template.isBaseline);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted max-w-xl">Shared Naje Health follow-up questionnaires, separate from the centrally managed baseline.</p>
      </div>

      <InlineAlert alert={alert} onDismiss={() => setAlert(null)} />
      <CreateTemplateForm onCreated={setAlert} />

      {error ? <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"><span>Supplemental templates could not be loaded.</span><Button type="button" variant="secondary" size="sm" onClick={() => void refetch()}>Retry</Button></div> : null}

      {loading && templates.length === 0 ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-surface animate-pulse" />
          ))}
        </div>
      ) : error ? null : templates.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-10 text-center">
          <ClipboardList className="size-8 text-muted" />
          <p className="text-sm text-muted">No templates yet. Create your first supplemental template above.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {templates.map((t) => (
            <Button
              key={t.id}
              href={`/consultant/pcq/${t.id}`}
              variant="ghost"
              className="flex h-auto w-full items-center gap-3 rounded-xl bg-white px-4 py-3 text-left hover:bg-primary/[0.04]"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-text">{t.name}</p>
                <p className="text-xs text-muted">
                  {formatLabel(t.consultationType)} · {t.versions.length} version{t.versions.length !== 1 ? "s" : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {t.isGlobal ? <Globe className="size-3.5 text-primary" /> : null}
                <Badge variant={TEMPLATE_STATUS_VARIANT[t.status] ?? "secondary"} className="capitalize">
                  {t.status}
                </Badge>
                <ChevronRight className="size-4 text-muted" />
              </div>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────

export function PCQTemplateManager() {
  const [consultationType, setConsultationType] = useState<string>(DEFAULT_CONSULTATION_TYPE);
  const [showContribution, setShowContribution] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Label htmlFor="baseline-consultation-type">Consultation type</Label>
          <select id="baseline-consultation-type" className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-text" value={consultationType} onChange={(event) => setConsultationType(event.target.value)}>
            {CONSULTATION_TYPE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button href="/consultant/pcq/contributions" variant="secondary">Contribution history</Button>
          <Button href="/consultant/pcq/supplemental" variant="secondary">Supplemental templates</Button>
          <Button type="button" variant="primary" onClick={() => setShowContribution(true)}><Plus className="size-4" /> Suggest a question</Button>
        </div>
      </div>
      <ActiveTemplateView consultationType={consultationType} />
      {showContribution ? <DetailModal title="Suggest a baseline question" subtitle="Suggestions are reviewed before they are added to the shared baseline." onClose={() => setShowContribution(false)} className="sm:max-w-2xl"><ContributionForm consultationType={consultationType} /></DetailModal> : null}
    </div>
  );
}

export function SupplementalTemplateManager() {
  return <MyTemplates />;
}
