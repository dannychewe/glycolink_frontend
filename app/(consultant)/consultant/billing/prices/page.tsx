import { ProgrammeBillingDashboard } from "@/components/consultant/billing/ProgrammeBillingDashboard";
import { ProgrammeBillingTabs } from "@/components/consultant/billing/ProgrammeBillingTabs";
import {
  ProgrammeAccessSummary,
  ProgrammePermissionGate,
} from "@/components/consultant/programmes/ProgrammePermissionGate";
import { ProgrammePermissionNotice } from "@/components/consultant/programmes/ProgrammePermissionNotice";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantBillingPricesPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        eyebrow="Billing setup"
        title="Programme prices"
        description="Browse care programmes and review their current prices and version history."
        breadcrumbs={[
          { label: "Programme billing", href: "/consultant/billing" },
          { label: "Prices" },
        ]}
      />
      <ProgrammeBillingTabs active="prices" />
      <ProgrammeAccessSummary />
      <ProgrammePermissionNotice scope="billing" />
      <ProgrammePermissionGate permissions={["billing.manage"]}>
        <ProgrammeBillingDashboard workflow="prices" />
      </ProgrammePermissionGate>
    </Container>
  );
}
