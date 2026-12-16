import { ProgrammePaymentHistory } from "@/components/consultant/billing/ProgrammePaymentHistory";
import { ProgrammeBillingTabs } from "@/components/consultant/billing/ProgrammeBillingTabs";
import { ProgrammePermissionGate } from "@/components/consultant/programmes/ProgrammePermissionGate";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantBillingPaymentsPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        eyebrow="Collections"
        title="Programme payments"
        description="Search and review payment status for programme invoices."
        breadcrumbs={[
          { label: "Programme billing", href: "/consultant/billing" },
          { label: "Payments" },
        ]}
      />
      <ProgrammeBillingTabs active="payments" />
      <ProgrammePermissionGate permissions={["billing.view"]}>
        <ProgrammePaymentHistory />
      </ProgrammePermissionGate>
    </Container>
  );
}
