import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { GraphqlConsultationsList } from "@/components/consultant/consultations/GraphqlConsultationsList";

export default function ConsultantConsultationsPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        title="Consultations"
        description="Start today’s consultations, continue open encounters, and review finalized consultations."
      />

      <GraphqlConsultationsList />
    </Container>
  );
}
