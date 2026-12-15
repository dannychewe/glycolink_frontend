import { ProgrammeAlertDetail } from "@/components/consultant/programmes/ProgrammeAlertWorkQueue";
import { ProgrammeAccessSummary, ProgrammePermissionGate } from "@/components/consultant/programmes/ProgrammePermissionGate";
import { ProgrammePermissionNotice } from "@/components/consultant/programmes/ProgrammePermissionNotice";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default async function ConsultantAlertDetailPage({
  params,
}: {
  params: Promise<{ alertId: string }>;
}) {
  const { alertId } = await params;

  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        eyebrow="Clinical alert"
        title="Alert detail"
        description="Review patient context, alert history, ownership, and available clinical actions."
        breadcrumbs={[
          { label: "Monitoring", href: "/consultant/monitoring" },
          { label: "Work queue", href: "/consultant/monitoring/alerts" },
          { label: "Alert detail" },
        ]}
      />

      <ProgrammeAccessSummary />
      <ProgrammePermissionNotice scope="clinical" />
      <ProgrammePermissionGate permissions={["monitoring.manage", "alerts.manage", "alerts.assign"]}>
        <ProgrammeAlertDetail alertId={alertId} />
      </ProgrammePermissionGate>
    </Container>
  );
}
