import { ProgrammeReportingDashboard } from "@/components/consultant/programmes/ProgrammeReportingDashboard";
import { ProgrammePermissionGate } from "@/components/consultant/programmes/ProgrammePermissionGate";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantReportsPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        eyebrow="Care operations"
        title="Programme reports"
        description="Review programme adherence, care team workload, clinical response times, and operational trends."
      />

      <ProgrammePermissionGate permissions={["reports.view"]}>
        <ProgrammeReportingDashboard />
      </ProgrammePermissionGate>
    </Container>
  );
}
