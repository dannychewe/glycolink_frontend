import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { GraphqlConsultantAppointmentsWorklist } from "@/components/consultant/appointments/GraphqlConsultantAppointmentsWorklist";

export default function ConsultantAppointmentsPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        title="Appointments"
        description="Review and manage your patient appointments."
      />

      <GraphqlConsultantAppointmentsWorklist />
    </Container>
  );
}
