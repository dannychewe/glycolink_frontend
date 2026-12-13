import { ProgrammeAdminDashboard } from "@/components/consultant/programmes/ProgrammeAdminDashboard";
import { ProgrammePermissionGate } from "@/components/consultant/programmes/ProgrammePermissionGate";
import { Container } from "@/components/ui/container";

export default async function ProgrammeJourneyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Container className="max-w-6xl space-y-6 py-2">
      <ProgrammePermissionGate permissions={["programme.manage"]}>
        <ProgrammeAdminDashboard workflow="journey" programmeId={id} />
      </ProgrammePermissionGate>
    </Container>
  );
}
