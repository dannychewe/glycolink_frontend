import { ProgrammePricesManagement } from "@/components/consultant/billing/ProgrammePricesManagement";
import { ProgrammeBillingTabs } from "@/components/consultant/billing/ProgrammeBillingTabs";
import { ProgrammePermissionGate } from "@/components/consultant/programmes/ProgrammePermissionGate";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantBillingPricesPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        eyebrow="Billing setup"
        title="Programme prices"
        description="Review and manage pricing for Naje Health care programmes."
        breadcrumbs={[
          { label: "Programme billing", href: "/consultant/billing" },
          { label: "Prices" },
        ]}
      />
      <ProgrammeBillingTabs active="prices" />
      <ProgrammePermissionGate permissions={["billing.manage"]}>
        <ProgrammePricesManagement />
      </ProgrammePermissionGate>
    </Container>
  );
}
