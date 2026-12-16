import { ProgrammeCareTeamPanel } from "@/components/consultant/programmes/ProgrammeCareTeamPanel";
import { ProgrammePermissionGate } from "@/components/consultant/programmes/ProgrammePermissionGate";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default async function ProgrammeTeamPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cohortId?: string }>;
}) {
  const [{ id }, { cohortId }] = await Promise.all([params, searchParams]);
  return (
    <Container className="space-y-6 py-2">
      <ProgrammePermissionGate permissions={["programme.manage"]}>
        <PageHeader
          title="Care team"
          description="Assign Naje Health consultants and care coordinators to manage this programme or a specific patient cohort."
          breadcrumbs={[{ label: "Care Programmes", href: "/consultant/programmes" }, { label: "Programme", href: `/consultant/programmes/${id}?tab=cohorts` }, { label: "Care team" }]}
        />
        <ProgrammeCareTeamPanel programmeId={id} initialCohortId={cohortId ?? ""} canManage />
      </ProgrammePermissionGate>
    </Container>
  );
}
