import { ProgrammePayerManagement } from "@/components/consultant/billing/ProgrammePayerManagement";
import { ProgrammeBillingTabs } from "@/components/consultant/billing/ProgrammeBillingTabs";
import { ProgrammePermissionGate } from "@/components/consultant/programmes/ProgrammePermissionGate";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantBillingPayersPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        eyebrow="Billing setup"
        title="Payers"
        description="Search payer records and add people or organizations responsible for programme invoices."
        breadcrumbs={[
          { label: "Programme billing", href: "/consultant/billing" },
          { label: "Payers" },
        ]}
      />
      <ProgrammeBillingTabs active="payers" />
      <ProgrammePermissionGate permissions={["billing.manage"]}>
        <ProgrammePayerManagement />
      </ProgrammePermissionGate>
    </Container>
  );
}
