"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@apollo/client";
import { AlertTriangle, CheckCircle2, ClipboardList, RotateCcw, Send, UserPlus, PhoneCall } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { SurfaceSection } from "@/components/ui/surface-section";
import { getGraphQLErrorMessage } from "@/lib/auth/session";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelector } from "@/components/ui/searchable-selector";
import { Select } from "@/components/ui/select";
import {
  Panel,
  PanelBody,
  PanelEmpty,
  PanelHeader,
  PanelList,
  PanelTitle,
} from "@/components/ui/panel";
import { Textarea } from "@/components/ui/textarea";
import { DetailModal } from "@/components/ui/detail-modal";
import { useAuth } from "@/features/auth/auth-context";
import {
  labelForChoice,
  PROGRAMME_CARE_TEAM_ROLE_OPTIONS,
  type ProgrammeCareTeamRoleValue,
} from "@/lib/programmes/choices";
import { hasProgrammePermission } from "@/lib/programmes/permissions";
import {
  ALERT_INTERVENTIONS_QUERY,
  ALERT_OWNERSHIP_HISTORY_QUERY,
  ALERT_DETAIL_QUERY,
  ASSIGN_ALERT_MUTATION,
  BEGIN_ALERT_REVIEW_MUTATION,
  CLAIM_ALERT_MUTATION,
  CLINIC_ALERT_WORK_QUEUE_QUERY,
  DISMISS_ALERT_MUTATION,
  ESCALATE_ALERT_MUTATION,
  RECORD_ALERT_INTERVENTION_MUTATION,
  RECORD_PATIENT_CONTACT_MUTATION,
  REASSIGN_ALERT_MUTATION,
  REOPEN_ALERT_MUTATION,
  PROGRAMME_ENROLMENT_QUERY,
  RETURN_ALERT_TO_QUEUE_MUTATION,
  RESOLVE_ALERT_MUTATION,
  type AlertOwnershipEvent,
  type AlertIntervention,
  type AlertWorkQueue,
  type MonitoringAlert,
  type ProgrammeEnrolment,
} from "@/lib/programmes/graphql";

type QueueData = {
  clinicAlertWorkQueue: AlertWorkQueue;
};

type InterventionsData = {
  alertInterventions: AlertIntervention[];
};

type OwnershipData = {
  alertOwnershipHistory: AlertOwnershipEvent[];
};

type AlertDetailData = {
  alertDetail: MonitoringAlert | null;
};

type AlertEnrolmentData = {
  programmeEnrolment: ProgrammeEnrolment | null;
};

type AlertMutationData<TName extends string> = {
  [key in TName]: { alert: MonitoringAlert };
};
type AlertIdVariables = { alertId: string };
type AlertReasonVariables = AlertIdVariables & { reason?: string };
type AlertRequiredReasonVariables = AlertIdVariables & { reason: string };
type AlertOwnerVariables = AlertIdVariables & { ownerUserId: string; reason?: string };
type InterventionAction =
  | "reviewed_reading"
  | "attempted_patient_contact"
  | "consultation_recommended"
  | "consultation_booked"
  | "clinical_consultation_completed"
  | "laboratory_test_requested"
  | "prescription_reviewed"
  | "referred_for_in_person_care"
  | "other";
type ContactChannel = "phone" | "message" | "in_person" | "other";
type ResolutionClassification =
  | "patient_contacted_plan_continued"
  | "consultation_completed"
  | "referred_for_further_assessment"
  | "reading_reviewed_no_further_action"
  | "care_plan_updated"
  | "duplicate_linked"
  | "other";
type DismissalReason =
  | "duplicate"
  | "invalid_or_corrected_reading"
  | "test_data"
  | "rule_configuration_issue"
  | "created_in_error"
  | "other";
type AlertInterventionInput = {
  actionType: InterventionAction;
  patientContactChannel?: ContactChannel;
  outcome?: string;
  clinicalNote?: string;
  followUpRequired?: boolean;
  visibility?: "clinical_internal" | "patient_visible";
};
type AlertInterventionVariables = AlertIdVariables & { data: AlertInterventionInput };
type AlertContactVariables = AlertIdVariables & {
  data: Omit<AlertInterventionInput, "actionType"> & { actionType: "patient_contacted" };
};
type AlertResolutionVariables = AlertIdVariables & { classification: ResolutionClassification; note: string };
type AlertDismissVariables = AlertIdVariables & { reason: DismissalReason; note?: string };
type AlertEscalationVariables = AlertIdVariables & {
  reason: string;
  toUserId?: string;
  toRole?: string;
  policyRef?: string;
};

function titleCase(value: string | null | undefined) {
  if (!value) return "Unknown";
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function severityVariant(value: string | null | undefined) {
  const normalized = (value ?? "").toUpperCase();
  if (normalized === "HIGH" || normalized === "CRITICAL") return "danger" as const;
  if (normalized === "MEDIUM" || normalized === "WARNING") return "warning" as const;
  return "secondary" as const;
}

function statusVariant(value: string | null | undefined) {
  const normalized = (value ?? "").toUpperCase();
  if (normalized === "RESOLVED" || normalized === "DISMISSED") return "success" as const;
  if (normalized === "UNDER_REVIEW" || normalized === "PATIENT_CONTACTED") return "primary" as const;
  if (normalized === "ESCALATED" || normalized === "OPEN") return "warning" as const;
  return "secondary" as const;
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-ZM", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function mapError(error: unknown) {
  if (error instanceof Error) return error.message;
  return "The alert could not be updated.";
}

function staffLabel(value: string | null | undefined) {
  if (!value) return "Queue";
  return `Staff ${value.slice(0, 8)}`;
}

const OPEN_ALERT_STATUSES = new Set([
  "NEW", "UNDER_REVIEW", "PATIENT_CONTACTED", "CONSULTATION_REQUIRED", "ESCALATED",
]);
const RESOLUTION_OPTIONS = [
  { value: "patient_contacted_plan_continued", label: "Patient contacted, plan continued" },
  { value: "consultation_completed", label: "Consultation completed" },
  { value: "referred_for_further_assessment", label: "Referred for further assessment" },
  { value: "reading_reviewed_no_further_action", label: "Reading reviewed, no further action" },
  { value: "care_plan_updated", label: "Care plan updated" },
  { value: "duplicate_linked", label: "Duplicate linked" },
  { value: "other", label: "Other" },
 ] as const satisfies readonly { value: ResolutionClassification; label: string }[];
const DISMISSAL_OPTIONS = [
  { value: "duplicate", label: "Duplicate" },
  { value: "invalid_or_corrected_reading", label: "Invalid or corrected reading" },
  { value: "test_data", label: "Test data" },
  { value: "rule_configuration_issue", label: "Rule configuration issue" },
  { value: "created_in_error", label: "Created in error" },
  { value: "other", label: "Other" },
 ] as const satisfies readonly { value: DismissalReason; label: string }[];
const CONTACT_CHANNEL_OPTIONS = [
  { value: "phone", label: "Phone" },
  { value: "message", label: "Message" },
  { value: "in_person", label: "In person" },
  { value: "other", label: "Other" },
 ] as const satisfies readonly { value: ContactChannel; label: string }[];
const INTERVENTION_OPTIONS = [
  { value: "reviewed_reading", label: "Reviewed reading" },
  { value: "attempted_patient_contact", label: "Attempted patient contact" },
  { value: "consultation_recommended", label: "Consultation recommended" },
  { value: "consultation_booked", label: "Consultation booked" },
  { value: "clinical_consultation_completed", label: "Consultation completed" },
  { value: "laboratory_test_requested", label: "Laboratory test requested" },
  { value: "prescription_reviewed", label: "Prescription reviewed" },
  { value: "referred_for_in_person_care", label: "Referred for in-person care" },
  { value: "other", label: "Other" },
 ] as const satisfies readonly { value: InterventionAction; label: string }[];

function AlertDetail({
  alert,
  onChanged,
}: {
  alert: MonitoringAlert;
  onChanged: () => void;
}) {
  const { user } = useAuth();
  const canManageAlerts = hasProgrammePermission(user, "alerts.manage");
  const canAssignAlerts = hasProgrammePermission(user, "alerts.assign");
  const [note, setNote] = useState("");
  const [ownerUserId, setOwnerUserId] = useState(alert.currentOwnerUserId ?? "");
  const [ownerReason, setOwnerReason] = useState("");
  const [escalationReason, setEscalationReason] = useState("");
  const [dismissReason, setDismissReason] = useState<DismissalReason | "">("");
  const [reopenReason, setReopenReason] = useState("");
  const [contactChannel, setContactChannel] = useState<ContactChannel>("phone");
  const [contactOutcome, setContactOutcome] = useState("");
  const [resolutionClassification, setResolutionClassification] = useState<ResolutionClassification | "">("");
  const [interventionType, setInterventionType] = useState<InterventionAction>("other");
  const [activeAction, setActiveAction] = useState<"contact" | "ownership" | "escalation" | "intervention" | "resolve" | "dismiss" | "reopen" | null>(null);
  const [escalationRole, setEscalationRole] = useState<ProgrammeCareTeamRoleValue>("doctor");
  const [escalationPolicyRef, setEscalationPolicyRef] = useState("");
  const [error, setError] = useState<string | null>(null);
  const interventionsQuery = useQuery<InterventionsData, AlertIdVariables>(ALERT_INTERVENTIONS_QUERY, {
    variables: { alertId: alert.id },
    fetchPolicy: "cache-and-network",
  });
  const ownershipQuery = useQuery<OwnershipData, AlertIdVariables>(ALERT_OWNERSHIP_HISTORY_QUERY, {
    variables: { alertId: alert.id },
    fetchPolicy: "cache-and-network",
  });
  const enrolmentQuery = useQuery<AlertEnrolmentData, { id: string }>(PROGRAMME_ENROLMENT_QUERY, {
    variables: { id: alert.programmeEnrolmentId ?? "" },
    skip: !alert.programmeEnrolmentId,
    fetchPolicy: "cache-and-network",
  });
  const careTeamOptions = useMemo(
    () =>
      (enrolmentQuery.data?.programmeEnrolment?.careTeamAssignments ?? [])
        .filter((assignment) => assignment.active)
        .map((assignment) => ({
          value: assignment.assignedUserId,
          label: assignment.assignedUserDisplayName || assignment.provider?.displayName || `Staff ${assignment.assignedUserId.slice(0, 8)}`,
          description: labelForChoice(PROGRAMME_CARE_TEAM_ROLE_OPTIONS, assignment.role),
          badge: labelForChoice(PROGRAMME_CARE_TEAM_ROLE_OPTIONS, assignment.role),
        })),
    [enrolmentQuery.data?.programmeEnrolment?.careTeamAssignments],
  );
  const isOpen = OPEN_ALERT_STATUSES.has(alert.status.toUpperCase());
  const isClosed = alert.status.toUpperCase() === "RESOLVED" || alert.status.toUpperCase() === "DISMISSED";
  const enrolment = enrolmentQuery.data?.programmeEnrolment;
  const viewerIsDoctor = Boolean(
    user?.isSuperuser || user?.primaryRole === "ADMIN" ||
    (!alert.programmeEnrolmentId && (user?.accountType === "CONSULTANT" || user?.primaryRole === "CONSULTANT")) ||
    (alert.currentOwnerUserId === user?.id && alert.ownerCareTeamRole?.toLowerCase() === "doctor") ||
    enrolment?.careTeamAssignments.some((assignment) =>
      assignment.active && assignment.assignedUserId === user?.id && assignment.role.toLowerCase() === "doctor",
    ) || enrolment?.leadProvider?.userId === user?.id,
  );
  const hasResolutionIntervention = (interventionsQuery.data?.alertInterventions ?? []).length > 0;
  const resolutionCanSkipIntervention = ["reading_reviewed_no_further_action", "duplicate_linked"].includes(resolutionClassification);

  useEffect(() => {
    setOwnerUserId(alert.currentOwnerUserId ?? "");
  }, [alert.currentOwnerUserId, alert.id]);
  const [claim, claimState] = useMutation<AlertMutationData<"claimAlert">, AlertIdVariables>(CLAIM_ALERT_MUTATION);
  const [assign, assignState] = useMutation<AlertMutationData<"assignAlert">, AlertOwnerVariables>(ASSIGN_ALERT_MUTATION);
  const [reassign, reassignState] = useMutation<AlertMutationData<"reassignAlert">, AlertOwnerVariables>(REASSIGN_ALERT_MUTATION);
  const [returnToQueue, returnState] = useMutation<AlertMutationData<"returnAlertToQueue">, AlertReasonVariables>(RETURN_ALERT_TO_QUEUE_MUTATION);
  const [beginReview, reviewState] = useMutation<AlertMutationData<"beginAlertReview">, AlertIdVariables>(BEGIN_ALERT_REVIEW_MUTATION);
  const [recordContact, contactState] = useMutation<AlertMutationData<"recordPatientContact">, AlertContactVariables>(RECORD_PATIENT_CONTACT_MUTATION);
  const [recordIntervention, interventionState] = useMutation<{ recordAlertIntervention: { intervention: AlertIntervention } }, AlertInterventionVariables>(RECORD_ALERT_INTERVENTION_MUTATION);
  const [resolve, resolveState] = useMutation<AlertMutationData<"resolveAlert">, AlertResolutionVariables>(RESOLVE_ALERT_MUTATION);
  const [dismiss, dismissState] = useMutation<AlertMutationData<"dismissAlert">, AlertDismissVariables>(DISMISS_ALERT_MUTATION);
  const [reopen, reopenState] = useMutation<AlertMutationData<"reopenAlert">, AlertRequiredReasonVariables>(REOPEN_ALERT_MUTATION);
  const [escalate, escalateState] = useMutation<AlertMutationData<"escalateAlert">, AlertEscalationVariables>(ESCALATE_ALERT_MUTATION);
  const saving =
    claimState.loading ||
    assignState.loading ||
    reassignState.loading ||
    returnState.loading ||
    reviewState.loading ||
    contactState.loading ||
    interventionState.loading ||
    resolveState.loading ||
    dismissState.loading ||
    reopenState.loading ||
    escalateState.loading;

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      setNote("");
      setOwnerReason("");
      setEscalationReason("");
      setDismissReason("");
      setReopenReason("");
      setContactOutcome("");
      setActiveAction(null);
      onChanged();
      void interventionsQuery.refetch().catch(() => undefined);
      void ownershipQuery.refetch().catch(() => undefined);
    } catch (err) {
      setError(mapError(err));
    }
  }

  return (
    <SurfaceSection className="space-y-5">
      <SectionHeading title="Alert detail" icon={ClipboardList} action={<div className="flex flex-wrap gap-2">
          <Badge variant={severityVariant(alert.severity)}>{titleCase(alert.severity)}</Badge>
          <Badge variant={statusVariant(alert.status)}>{titleCase(alert.status)}</Badge>
        </div>} />
        {error ? <p className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">{error}</p> : null}
        {[interventionsQuery, ownershipQuery, enrolmentQuery].map((query, index) => query.error ? (
          <div key={index} role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
            <span>{getGraphQLErrorMessage(query.error, "Some alert details could not be loaded.")}</span>
            <Button type="button" size="sm" variant="secondary" disabled={query.loading} onClick={() => void query.refetch()}>Retry</Button>
          </div>
        ) : null)}
        <div className="rounded-xl bg-primary/[0.045] px-4 py-3">
          <p className="break-words text-sm font-semibold text-text">{alert.message ?? titleCase(alert.type)}</p>
          <p className="mt-1 text-xs text-muted">
            {titleCase(alert.category)} · due {formatDateTime(alert.dueAt)} · queued {formatDateTime(alert.queuedAt ?? alert.createdAt)}
          </p>
          {alert.observationValue ? (
            <p className="mt-2 text-sm text-muted">
              Reading: {alert.observationValue} {alert.observationUnit ?? ""} {titleCase(alert.observationContext)}
            </p>
          ) : null}
          <p className="mt-2 text-xs text-muted">
            Patient: {alert.patientDisplayName || "Patient name unavailable"} · Assigned to: {alert.currentOwnerDisplayName || staffLabel(alert.currentOwnerUserId)} · {labelForChoice(PROGRAMME_CARE_TEAM_ROLE_OPTIONS, alert.ownerCareTeamRole)}
          </p>
        </div>

        {isOpen ? <section className="space-y-3 rounded-xl bg-primary/[0.045] p-4">
          <div><h3 className="text-sm font-semibold text-text">Alert actions</h3><p className="mt-1 text-xs text-muted">Choose one action to review, assign, contact, or document this alert.</p></div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" disabled={!canManageAlerts || saving} onClick={() => void run(() => claim({ variables: { alertId: alert.id } }))}>Claim</Button>
            <Button type="button" size="sm" variant="secondary" disabled={!canManageAlerts || saving} onClick={() => void run(() => beginReview({ variables: { alertId: alert.id } }))}>Begin review</Button>
            <Button type="button" size="sm" variant="secondary" disabled={!canManageAlerts} onClick={() => setActiveAction("contact")}><PhoneCall className="size-4" />Record contact</Button>
            {alert.programmeEnrolmentId ? <Button type="button" size="sm" variant="secondary" disabled={!canAssignAlerts} onClick={() => setActiveAction("ownership")}><UserPlus className="size-4" />Manage ownership</Button> : null}
            <Button type="button" size="sm" variant="secondary" disabled={!canAssignAlerts} onClick={() => setActiveAction("escalation")}><Send className="size-4" />Escalate</Button>
            <Button type="button" size="sm" variant="secondary" disabled={!canManageAlerts} onClick={() => setActiveAction("intervention")}>Add clinical note</Button>
            <Button type="button" size="sm" variant="secondary" disabled={!viewerIsDoctor || !canManageAlerts} onClick={() => setActiveAction("resolve")}>Resolve</Button>
            <Button type="button" size="sm" variant="secondary" disabled={!viewerIsDoctor || !canManageAlerts} onClick={() => setActiveAction("dismiss")}>Dismiss</Button>
          </div>
        </section> : null}

        {isClosed ? <section className="space-y-3 rounded-xl bg-primary/[0.045] p-4"><div><h3 className="text-sm font-semibold text-text">Closed alert</h3><p className="mt-1 text-xs text-muted">This alert is closed. Reopen it to continue clinical work.</p></div><Button type="button" size="sm" variant="secondary" disabled={!canManageAlerts} onClick={() => setActiveAction("reopen")}><RotateCcw className="size-4" />Reopen alert</Button></section> : null}

        {activeAction ? <DetailModal
          title={{ contact: "Record patient contact", ownership: "Manage alert ownership", escalation: "Escalate alert", intervention: "Add clinical note", resolve: "Resolve alert", dismiss: "Dismiss alert", reopen: "Reopen alert" }[activeAction]}
          subtitle="Complete the fields for this action. Required information is checked before it is submitted."
          onClose={() => setActiveAction(null)}
          footer={<div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" disabled={saving} onClick={() => setActiveAction(null)}>Cancel</Button>
            {activeAction === "contact" ? <Button type="button" disabled={!canManageAlerts || saving || !contactOutcome.trim()} onClick={() => void run(() => recordContact({ variables: { alertId: alert.id, data: { actionType: "patient_contacted", patientContactChannel: contactChannel, outcome: contactOutcome.trim(), followUpRequired: false, visibility: "clinical_internal" } } }))}>Record contact</Button> : null}
            {activeAction === "ownership" ? <>
              <Button type="button" variant="secondary" disabled={!canAssignAlerts || saving || !ownerUserId.trim() || enrolmentQuery.loading || careTeamOptions.length === 0} onClick={() => void run(() => assign({ variables: { alertId: alert.id, ownerUserId: ownerUserId.trim(), reason: ownerReason || undefined } }))}>Assign</Button>
              <Button type="button" disabled={!canAssignAlerts || saving || !ownerUserId.trim() || enrolmentQuery.loading || careTeamOptions.length === 0} onClick={() => void run(() => reassign({ variables: { alertId: alert.id, ownerUserId: ownerUserId.trim(), reason: ownerReason || undefined } }))}>Reassign</Button>
              <Button type="button" variant="secondary" disabled={!canAssignAlerts || saving} onClick={() => void run(() => returnToQueue({ variables: { alertId: alert.id, reason: ownerReason || undefined } }))}>Return to queue</Button>
            </> : null}
            {activeAction === "escalation" ? <Button type="button" disabled={!canAssignAlerts || saving || !escalationReason.trim()} onClick={() => void run(() => escalate({ variables: { alertId: alert.id, reason: escalationReason.trim(), toUserId: ownerUserId.trim() || undefined, toRole: escalationRole, policyRef: escalationPolicyRef.trim() || undefined } }))}>Escalate</Button> : null}
            {activeAction === "intervention" ? <Button type="button" disabled={!canManageAlerts || saving || !note.trim()} onClick={() => void run(() => recordIntervention({ variables: { alertId: alert.id, data: { actionType: interventionType, clinicalNote: note.trim(), followUpRequired: false, visibility: "clinical_internal" } } }))}>Save intervention</Button> : null}
            {activeAction === "resolve" ? <Button type="button" disabled={!viewerIsDoctor || !canManageAlerts || saving || !note.trim() || !resolutionClassification || (!hasResolutionIntervention && !resolutionCanSkipIntervention)} onClick={() => resolutionClassification && void run(() => resolve({ variables: { alertId: alert.id, classification: resolutionClassification, note: note.trim() } }))}>Resolve alert</Button> : null}
            {activeAction === "dismiss" ? <Button type="button" disabled={!viewerIsDoctor || !canManageAlerts || saving || !dismissReason} onClick={() => dismissReason && void run(() => dismiss({ variables: { alertId: alert.id, reason: dismissReason, note: note.trim() || undefined } }))}>Dismiss alert</Button> : null}
            {activeAction === "reopen" ? <Button type="button" disabled={!canManageAlerts || saving || !reopenReason.trim()} onClick={() => void run(() => reopen({ variables: { alertId: alert.id, reason: reopenReason.trim() } }))}>Reopen alert</Button> : null}
          </div>}
        >
          <div className="space-y-4">
            {error ? <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">{error}</p> : null}
            {activeAction === "contact" ? <>
              <div className="space-y-1.5"><Label htmlFor={`alert-contact-channel-${alert.id}`}>Contact channel</Label><Select id={`alert-contact-channel-${alert.id}`} value={contactChannel} options={CONTACT_CHANNEL_OPTIONS} onChange={(event) => setContactChannel(event.target.value as ContactChannel)} /></div>
              <div className="space-y-1.5"><Label htmlFor={`alert-contact-outcome-${alert.id}`}>Contact outcome</Label><Textarea id={`alert-contact-outcome-${alert.id}`} value={contactOutcome} onChange={(event) => setContactOutcome(event.target.value)} placeholder="What happened?" /></div>
            </> : null}
            {activeAction === "ownership" ? <>
              <SearchableSelector id={`alert-owner-${alert.id}`} label="Assign to staff member" value={ownerUserId} options={careTeamOptions} placeholder="Search care team" emptyLabel={enrolmentQuery.loading ? "Loading care team..." : "No active care-team members found"} disabled={!canAssignAlerts || !alert.programmeEnrolmentId || enrolmentQuery.loading} onChange={setOwnerUserId} />
              <div className="space-y-1.5"><Label htmlFor={`alert-owner-reason-${alert.id}`}>Reason (optional)</Label><Input id={`alert-owner-reason-${alert.id}`} value={ownerReason} onChange={(event) => setOwnerReason(event.target.value)} placeholder="Why is ownership changing?" /></div>
            </> : null}
            {activeAction === "escalation" ? <>
              <div className="space-y-1.5"><Label htmlFor={`alert-escalation-reason-${alert.id}`}>Escalation reason</Label><Textarea id={`alert-escalation-reason-${alert.id}`} value={escalationReason} onChange={(event) => setEscalationReason(event.target.value)} placeholder="Why does this need escalation?" /></div>
              <div className="space-y-1.5"><Label htmlFor={`alert-escalation-role-${alert.id}`}>Escalation role</Label><Select id={`alert-escalation-role-${alert.id}`} value={escalationRole} options={[...PROGRAMME_CARE_TEAM_ROLE_OPTIONS]} disabled={!canAssignAlerts} onChange={(event) => setEscalationRole(event.target.value as ProgrammeCareTeamRoleValue)} /></div>
              <div className="space-y-1.5"><Label htmlFor={`alert-policy-${alert.id}`}>Escalation policy reference (optional)</Label><Input id={`alert-policy-${alert.id}`} value={escalationPolicyRef} onChange={(event) => setEscalationPolicyRef(event.target.value)} placeholder="Policy or protocol reference" /></div>
            </> : null}
            {activeAction === "intervention" ? <>
              <div className="space-y-1.5"><Label htmlFor={`alert-intervention-type-${alert.id}`}>Action recorded</Label><Select id={`alert-intervention-type-${alert.id}`} value={interventionType} options={INTERVENTION_OPTIONS} onChange={(event) => setInterventionType(event.target.value as InterventionAction)} /></div>
              <div className="space-y-1.5"><Label htmlFor={`alert-clinical-note-${alert.id}`}>Clinical note</Label><Textarea id={`alert-clinical-note-${alert.id}`} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Document the review or intervention" /></div>
            </> : null}
            {activeAction === "resolve" ? <>
              <div className="space-y-1.5"><Label htmlFor={`alert-resolution-classification-${alert.id}`}>Resolution outcome</Label><Select id={`alert-resolution-classification-${alert.id}`} value={resolutionClassification} options={RESOLUTION_OPTIONS} placeholder="Choose an outcome" onChange={(event) => setResolutionClassification(event.target.value as ResolutionClassification | "")} /></div>
              <div className="space-y-1.5"><Label htmlFor={`alert-resolution-note-${alert.id}`}>Resolution note</Label><Textarea id={`alert-resolution-note-${alert.id}`} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Document the resolution" /></div>
              {!hasResolutionIntervention && !resolutionCanSkipIntervention ? <p className="text-sm text-muted">Save an intervention before resolving this alert.</p> : null}
            </> : null}
            {activeAction === "dismiss" ? <>
              <div className="space-y-1.5"><Label htmlFor={`alert-dismiss-reason-${alert.id}`}>Dismissal reason</Label><Select id={`alert-dismiss-reason-${alert.id}`} value={dismissReason} options={DISMISSAL_OPTIONS} placeholder="Choose a reason" onChange={(event) => setDismissReason(event.target.value as DismissalReason | "")} /></div>
              <div className="space-y-1.5"><Label htmlFor={`alert-dismiss-note-${alert.id}`}>Note (optional)</Label><Textarea id={`alert-dismiss-note-${alert.id}`} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Additional context" /></div>
            </> : null}
            {activeAction === "reopen" ? <div className="space-y-1.5"><Label htmlFor={`alert-reopen-reason-${alert.id}`}>Reason for reopening</Label><Textarea id={`alert-reopen-reason-${alert.id}`} value={reopenReason} onChange={(event) => setReopenReason(event.target.value)} placeholder="Why is this alert being reopened?" /></div> : null}
          </div>
        </DetailModal> : null}

        <div className="grid gap-4 xl:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">Interventions</p>
          {(interventionsQuery.data?.alertInterventions ?? []).length === 0 ? (
            <p className="text-sm text-muted">No interventions recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {(interventionsQuery.data?.alertInterventions ?? []).map((item) => (
                <div key={item.id} className="rounded-lg bg-primary/[0.045] px-3 py-2">
              <p className="break-words text-sm font-medium text-text">{titleCase(item.actionType)}</p>
                  <p className="mt-1 text-xs text-muted">
                    {formatDateTime(item.occurredAt)} · {titleCase(item.visibility)}
                  </p>
                  {item.outcome || item.clinicalNote || item.coordinationNote ? (
                    <p className="mt-1 break-words text-sm text-muted">{item.outcome ?? item.clinicalNote ?? item.coordinationNote}</p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">Ownership history</p>
          {(ownershipQuery.data?.alertOwnershipHistory ?? []).length === 0 ? (
            <p className="text-sm text-muted">No ownership changes recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {(ownershipQuery.data?.alertOwnershipHistory ?? []).map((item) => (
                <div key={item.id} className="rounded-lg bg-primary/[0.045] px-3 py-2">
                  <p className="break-words text-sm font-medium text-text">
                    {item.newOwnerUserId ? item.newOwnerDisplayName || staffLabel(item.newOwnerUserId) : "Returned to queue"}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {formatDateTime(item.changedAt)} | {labelForChoice(PROGRAMME_CARE_TEAM_ROLE_OPTIONS, item.careTeamRole)}
                  </p>
                  {item.reason ? <p className="mt-1 break-words text-sm text-muted">{item.reason}</p> : null}
                </div>
              ))}
            </div>
          )}
        </div>
        </div>
    </SurfaceSection>
  );
}

export function ProgrammeAlertWorkQueue() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [severity, setSeverity] = useState("");
  const [category, setCategory] = useState("");
  const [unassigned, setUnassigned] = useState(false);
  const [overdue, setOverdue] = useState(false);
  const [escalated, setEscalated] = useState(false);
  const [assignedToMe, setAssignedToMe] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);
  const queueQuery = useQuery<QueueData, {
    limit: number;
    page: number;
    search?: string;
    status?: string;
    severity?: string;
    category?: string;
    ownerUserId?: string;
    unassigned?: boolean;
    overdue?: boolean;
    escalated?: boolean;
  }>(CLINIC_ALERT_WORK_QUEUE_QUERY, {
    variables: { limit: 25, page, search: debouncedSearch || undefined, status: status || undefined, severity: severity || undefined, category: category || undefined, ownerUserId: assignedToMe ? user?.id : undefined, unassigned: unassigned || undefined, overdue: overdue || undefined, escalated: escalated || undefined },
    fetchPolicy: "cache-and-network",
  });
  const queue = queueQuery.data?.clinicAlertWorkQueue;
  const alerts = queue?.items ?? [];

  if (queueQuery.loading && !queue) {
    return <div className="h-96 animate-pulse rounded-lg bg-border/40" />;
  }

  if (queueQuery.error && !queue) {
    return (
      <Panel>
        <PanelBody className="flex flex-wrap items-center justify-between gap-3">
          <p role="alert" className="text-sm text-danger">{getGraphQLErrorMessage(queueQuery.error, "We couldn’t load the clinical alert work queue.")}</p>
          <Button type="button" size="sm" variant="secondary" disabled={queueQuery.loading} onClick={() => void queueQuery.refetch()}>Try again</Button>
        </PanelBody>
      </Panel>
    );
  }

  return (
    <div className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
      <Panel className="min-w-0">
        <PanelHeader>
          <PanelTitle icon={AlertTriangle} count={queue?.summary.openCount ?? alerts.length} countTone="danger">
            Naje Health alert queue
          </PanelTitle>
          <Button type="button" size="sm" variant="secondary" onClick={() => void queueQuery.refetch()}>
            Refresh
          </Button>
        </PanelHeader>
        {queueQuery.error ? <div role="alert" className="flex items-center justify-between gap-3 border-b border-danger/30 bg-danger/5 px-5 py-3 text-sm text-danger"><span>{getGraphQLErrorMessage(queueQuery.error, "Refresh failed. Showing the last loaded results.")}</span><Button type="button" size="sm" variant="secondary" disabled={queueQuery.loading} onClick={() => void queueQuery.refetch()}>Retry</Button></div> : null}
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
          <Input aria-label="Search alerts, patients, or assigned staff" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search alerts, patients, or staff" className="min-w-56 flex-1" />
          <Select aria-label="Filter by status" value={status} options={[{ value: "", label: "All statuses" }, ...["NEW", "UNDER_REVIEW", "PATIENT_CONTACTED", "CONSULTATION_REQUIRED", "ESCALATED"].map((value) => ({ value, label: titleCase(value) }))]} onChange={(event) => { setStatus(event.target.value); setPage(1); }} />
          <Select aria-label="Filter by severity" value={severity} options={[{ value: "", label: "All severity" }, ...["INFO", "WARNING", "HIGH", "CRITICAL"].map((value) => ({ value, label: titleCase(value) }))]} onChange={(event) => { setSeverity(event.target.value); setPage(1); }} />
          <Select aria-label="Filter by category" value={category} options={[{ value: "", label: "All categories" }, ...["CLINICAL_THRESHOLD", "MONITORING_GAP", "FOLLOW_UP"].map((value) => ({ value, label: titleCase(value) }))]} onChange={(event) => { setCategory(event.target.value); setPage(1); }} />
          <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={unassigned} onChange={(event) => { setUnassigned(event.target.checked); setPage(1); }} />Unassigned</label>
          <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={assignedToMe} disabled={!user?.id} onChange={(event) => { setAssignedToMe(event.target.checked); setPage(1); }} />Assigned to me</label>
          <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={overdue} onChange={(event) => { setOverdue(event.target.checked); setPage(1); }} />Overdue</label>
          <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={escalated} onChange={(event) => { setEscalated(event.target.checked); setPage(1); }} />Escalated</label>
        </div>
        {alerts.length === 0 ? (
          <PanelEmpty>
            <CheckCircle2 className="mx-auto size-8 text-success" />
            <p className="mt-3 font-medium text-text">{search || status || severity || category || unassigned || assignedToMe || overdue || escalated ? "No alerts match these filters" : "No open alerts"}</p>
            <p className="mt-1 text-xs text-muted">Open clinical alerts across Naje Health appear here.</p>
          </PanelEmpty>
        ) : (
          <PanelList>
            {alerts.map((alert) => (
              <Link
                key={alert.id}
                href={`/consultant/monitoring/alerts/${alert.id}`}
                className="block w-full px-5 py-4 text-left transition-colors hover:bg-background"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={severityVariant(alert.severity)}>{titleCase(alert.severity)}</Badge>
                  <Badge variant={statusVariant(alert.status)}>{titleCase(alert.status)}</Badge>
                </div>
                <p className="mt-2 text-sm font-medium text-text">{alert.patientDisplayName || "Patient name unavailable"}</p>
                <p className="mt-2 break-words text-sm font-medium text-text">{alert.message ?? titleCase(alert.type)}</p>
                <p className="mt-1 text-xs text-muted">
                  {titleCase(alert.category)} · due {formatDateTime(alert.dueAt)}
                </p>
              </Link>
            ))}
          </PanelList>
        )}
      </Panel>

      <div className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>{queue?.total ?? 0} alerts · page {queue?.page ?? page} of {Math.max(1, Math.ceil((queue?.total ?? 0) / (queue?.limit || 25)))}</span>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="secondary" disabled={page <= 1 || queueQuery.loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
          <Button type="button" size="sm" variant="secondary" disabled={page >= Math.ceil((queue?.total ?? 0) / (queue?.limit || 25)) || queueQuery.loading} onClick={() => setPage((value) => value + 1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}

export function ProgrammeAlertDetail({ alertId }: { alertId: string }) {
  const detailQuery = useQuery<AlertDetailData, AlertIdVariables>(ALERT_DETAIL_QUERY, {
    variables: { alertId },
    fetchPolicy: "cache-and-network",
  });
  const alert = detailQuery.data?.alertDetail;
  if (detailQuery.loading && !alert) return <div className="h-80 animate-pulse rounded-lg bg-border/40" />;
  if (detailQuery.error || !alert) return (
    <Panel><PanelBody className="flex items-center justify-between gap-3">
      <p role="alert" className="text-sm text-danger">{getGraphQLErrorMessage(detailQuery.error, "We couldn’t load this alert.")}</p>
      <Button type="button" size="sm" variant="secondary" onClick={() => void detailQuery.refetch()}>Retry</Button>
    </PanelBody></Panel>
  );
  return <AlertDetail alert={alert} onChanged={() => void detailQuery.refetch().catch(() => undefined)} />;
}
