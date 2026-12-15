"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client";
import { Save, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel, PanelBody, PanelEmpty, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/features/auth/auth-context";
import { getGraphQLErrorMessage } from "@/lib/auth/session";
import {
  ASSIGN_PROGRAMME_TEAM_MUTATION,
  PROGRAMME_TEAM_CANDIDATES_QUERY,
  PROGRAMME_CARE_TEAM_QUERY,
  PROGRAMME_COHORTS_QUERY,
  ProgrammeCareTeamRoleOptions,
  type ProgrammeCareTeamCandidate,
  type ProgrammeCohort,
  type ProgrammeTeamMember,
} from "@/lib/programmes/graphql";

type CareTeamPanelProps = { programmeId: string; canManage: boolean; initialCohortId?: string };
type TeamRole = (typeof ProgrammeCareTeamRoleOptions)[number]["value"];
type TeamAssignmentPayload = { role: TeamRole; userId?: string; providerId?: string; remove?: boolean };
type TeamData = { programmeCareTeam: ProgrammeTeamMember[] };
type CandidateData = { programmeCareTeamCandidates: ProgrammeCareTeamCandidate[] };
type CohortData = { programmeCohorts: ProgrammeCohort[] };

const ROLE_LABELS: Record<TeamRole, string> = {
  DOCTOR: "Doctor",
  NURSE: "Nurse",
  CARE_COORDINATOR: "Care coordinator",
};

export function ProgrammeCareTeamPanel({ programmeId, canManage, initialCohortId = "" }: CareTeamPanelProps) {
  const { user } = useAuth();
  const [cohortId, setCohortId] = useState(initialCohortId);
  const [selected, setSelected] = useState<Partial<Record<TeamRole, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const cohortsQuery = useQuery<CohortData>(PROGRAMME_COHORTS_QUERY, {
    variables: { programmeId },
    fetchPolicy: "cache-and-network",
    skip: !canManage,
  });
  const teamQuery = useQuery<TeamData>(PROGRAMME_CARE_TEAM_QUERY, {
    variables: { programmeId, cohortId: cohortId || undefined },
    fetchPolicy: "cache-and-network",
    skip: !canManage,
  });
  const candidatesQuery = useQuery<CandidateData>(PROGRAMME_TEAM_CANDIDATES_QUERY, {
    variables: { programmeId },
    fetchPolicy: "cache-and-network",
    skip: !canManage,
  });
  const [assignTeam, { loading: saving }] = useMutation(ASSIGN_PROGRAMME_TEAM_MUTATION);
  const members = useMemo(() => teamQuery.data?.programmeCareTeam ?? [], [teamQuery.data?.programmeCareTeam]);
  const candidates = candidatesQuery.data?.programmeCareTeamCandidates ?? [];
  const cohorts = cohortsQuery.data?.programmeCohorts ?? [];
  const membersByRole = useMemo(() => new Map(members.map((member) => [member.role.toUpperCase() as TeamRole, member])), [members]);

  useEffect(() => {
    setSelected(Object.fromEntries(
      ProgrammeCareTeamRoleOptions.flatMap(({ value }) => {
        const member = membersByRole.get(value);
        return member ? [[value, member.assignedUserId]] : [];
      }),
    ));
    setSuccess(null);
  }, [membersByRole]);

  async function saveAssignments() {
    setError(null);
    setSuccess(null);
    const assignments = ProgrammeCareTeamRoleOptions.flatMap<TeamAssignmentPayload>(({ value }) => {
      const selectedUserId = selected[value];
      if (selectedUserId) {
        const existing = membersByRole.get(value);
        if (existing?.assignedUserId === selectedUserId) return [];
        const candidate = candidates.find((item) => item.userId === selectedUserId);
        if (!candidate) return [];
        return [{ role: value, ...(candidate.providerId ? { providerId: candidate.providerId } : { userId: candidate.userId }) }];
      }
      const existing = membersByRole.get(value);
      if (existing && (!cohortId || existing.cohortId === cohortId)) return [{ role: value, remove: true }];
      return [];
    });
    if (!assignments.length) {
      setSuccess("Care team is already up to date.");
      return;
    }
    try {
      await assignTeam({ variables: { programmeId, cohortId: cohortId || undefined, assignments } });
      await teamQuery.refetch();
      setSuccess("Care team saved.");
    } catch (caught) {
      setError(getGraphQLErrorMessage(caught, "The care team could not be saved."));
    }
  }

  if (!canManage) {
    return <Panel><PanelBody><PanelEmpty>Care team assignments are managed by a Naje Health programme admin.</PanelEmpty></PanelBody></Panel>;
  }

  return (
    <div className="space-y-5">
      <div className="max-w-xl space-y-2">
        <label htmlFor="programme-team-cohort" className="text-sm font-medium text-text">Care team scope</label>
        <Select
          id="programme-team-cohort"
          value={cohortId}
          options={[{ value: "", label: "Default team for this programme" }, ...cohorts.map((cohort) => ({ value: cohort.id, label: cohort.label }))]}
          disabled={cohortsQuery.loading}
          onChange={(event) => { setCohortId(event.target.value); setError(null); }}
        />
        <p className="text-sm text-muted">A cohort team manages patients enrolled in that cohort. The default team applies when a cohort has no role specific override.</p>
      </div>

      {cohortsQuery.error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          <span>{getGraphQLErrorMessage(cohortsQuery.error, "Cohorts could not be loaded.")}</span>
          <Button type="button" size="sm" variant="secondary" onClick={() => void cohortsQuery.refetch()}>Reload cohorts</Button>
        </div>
      ) : null}

      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      {success ? <p role="status" className="text-sm text-success">{success}</p> : null}
      {teamQuery.error || candidatesQuery.error ? (
        <Panel><PanelBody><div className="space-y-3"><p role="alert" className="text-sm text-danger">{getGraphQLErrorMessage(teamQuery.error ?? candidatesQuery.error, "Care team details could not be loaded.")}</p><Button type="button" variant="secondary" onClick={() => { void teamQuery.refetch(); void candidatesQuery.refetch(); }}>Try again</Button></div></PanelBody></Panel>
      ) : (
        <Panel>
          <PanelHeader><PanelTitle icon={Users}>Programme care team</PanelTitle></PanelHeader>
          <PanelBody>
            {teamQuery.loading && !teamQuery.data ? <p className="text-sm text-muted">Loading current team…</p> : null}
            {!candidates.length && !candidatesQuery.loading ? <PanelEmpty>No active Naje Health team members are available. Add a consultant or team member first.</PanelEmpty> : (
              <div className="max-w-2xl space-y-5">
                {ProgrammeCareTeamRoleOptions.map(({ value }) => {
                  const member = membersByRole.get(value);
                  const inherited = Boolean(cohortId && member && member.cohortId !== cohortId);
                  const eligible = candidates.filter((candidate) => candidate.roles.some((role) => role.toUpperCase() === value));
                  return (
                    <div key={value} className="space-y-2">
                      <label htmlFor={`team-${value}`} className="text-sm font-medium text-text">{ROLE_LABELS[value]}</label>
                      <Select
                        id={`team-${value}`}
                        value={selected[value] ?? ""}
                        options={[
                          { value: "", label: inherited ? "Using programme default" : "Unassigned" },
                          ...eligible.map((candidate) => ({ value: candidate.userId, label: `${candidate.displayName}${candidate.userId === user?.id ? " (you)" : ""}` })),
                        ]}
                        disabled={candidatesQuery.loading || saving}
                        onChange={(event) => setSelected((current) => ({ ...current, [value]: event.target.value }))}
                      />
                      {inherited ? <p className="text-xs text-muted">Current default: {member?.assignedUserDisplayName}. Choose someone else to set a cohort override.</p> : null}
                    </div>
                  );
                })}
                <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
                  <Button type="button" disabled={saving || teamQuery.loading || candidatesQuery.loading} onClick={() => void saveAssignments()}>
                    <Save className="size-4" />{saving ? "Saving…" : "Save care team"}
                  </Button>
                  {candidates.some((candidate) => candidate.userId === user?.id && candidate.providerId) ? <span className="text-xs text-muted">Your consultant profile is available for assignment.</span> : null}
                </div>
              </div>
            )}
          </PanelBody>
        </Panel>
      )}
    </div>
  );
}
