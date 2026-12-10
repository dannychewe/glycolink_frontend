import { ArrowLeft } from "lucide-react";
import { ProgrammeCareTeamPanel } from "@/components/consultant/programmes/ProgrammeCareTeamPanel";
import { ProgrammePermissionGate } from "@/components/consultant/programmes/ProgrammePermissionGate";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export default async function ProgrammeTeamPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cohortId?: string }>;
}) {
  const [{ id }, { cohortId }] = await Promise.all([params, searchParams]);
  return (
    <Container className="max-w-5xl space-y-6 py-2">
      <ProgrammePermissionGate permissions={["programme.manage"]}>
        <div className="space-y-2">
          <Button href={`/consultant/programmes/${id}?tab=cohorts`} variant="ghost" size="sm">
            <ArrowLeft className="size-4" />
            Back to programme
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-text">Care team</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">Assign Naje Health consultants and care coordinators to manage this programme or a specific patient cohort.</p>
          </div>
        </div>
        <ProgrammeCareTeamPanel programmeId={id} initialCohortId={cohortId ?? ""} canManage />
      </ProgrammePermissionGate>
    </Container>
  );
}
