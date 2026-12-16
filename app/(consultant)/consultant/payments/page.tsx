import { ProviderAppointmentPayments } from "@/components/consultant/payments/ProviderAppointmentPayments";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantPaymentsPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        title="Consultation Payments"
        description="Review payment status and earnings for your consultations. Programme billing is managed separately."
      />
      <ProviderAppointmentPayments />
    </Container>
  );
}
