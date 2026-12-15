import { ConsultantGlucoseReadingsOverview } from "@/components/consultant/monitoring/ConsultantGlucoseReadingsOverview";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantMonitoringReadingsPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        eyebrow="Patient monitoring"
        title="Latest glucose by patient"
        description="Review each patient’s latest glucose reading. Open a patient record to see their full reading history."
        breadcrumbs={[
          { label: "Monitoring", href: "/consultant/monitoring" },
          { label: "Readings" },
        ]}
      />
      <ConsultantGlucoseReadingsOverview limit={50} showViewAll={false} />
    </Container>
  );
}
