import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { GraphqlPrescriptionsPage } from "@/components/consultant/prescriptions/GraphqlPrescriptionsPage";

export default function ConsultantPrescriptionsPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        title="Prescriptions"
        description="Review active medication orders issued from your consultations."
      />

      <GraphqlPrescriptionsPage />
    </Container>
  );
}
