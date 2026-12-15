import { ProgrammeAlertWorkQueue } from "@/components/consultant/programmes/ProgrammeAlertWorkQueue";
import { ProgrammeAccessSummary, ProgrammePermissionGate } from "@/components/consultant/programmes/ProgrammePermissionGate";
import { ProgrammePermissionNotice } from "@/components/consultant/programmes/ProgrammePermissionNotice";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantMonitoringAlertsPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        title="Clinical work queue"
        description="Search and triage clinical alerts across Naje Health, then open an alert to review its history and take action."
        breadcrumbs={[
          { label: "Monitoring", href: "/consultant/monitoring" },
          { label: "Work queue" },
        ]}
      />
      <ProgrammeAccessSummary />
      <ProgrammePermissionNotice scope="clinical" />
      <ProgrammePermissionGate permissions={["monitoring.manage", "alerts.manage", "alerts.assign"]}>
        <ProgrammeAlertWorkQueue />
      </ProgrammePermissionGate>
    </Container>
  );
}
