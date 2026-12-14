import { ProgrammeBillingDashboard } from "@/components/consultant/billing/ProgrammeBillingDashboard";
import { ProgrammeBillingTabs } from "@/components/consultant/billing/ProgrammeBillingTabs";
import {
  ProgrammeAccessSummary,
  ProgrammePermissionGate,
} from "@/components/consultant/programmes/ProgrammePermissionGate";
import { ProgrammePermissionNotice } from "@/components/consultant/programmes/ProgrammePermissionNotice";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantBillingInvoicesPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        eyebrow="Payment requests"
        title="Programme invoices"
        description="Review programme invoices and open the setup dialog to attach billing or create an invoice."
        breadcrumbs={[
          { label: "Programme billing", href: "/consultant/billing" },
          { label: "Invoices" },
        ]}
      />
      <ProgrammeBillingTabs active="invoices" />
      <ProgrammeAccessSummary />
      <ProgrammePermissionNotice scope="billing" />
      <ProgrammePermissionGate permissions={["billing.manage"]}>
        <ProgrammeBillingDashboard workflow="invoices" />
      </ProgrammePermissionGate>
    </Container>
  );
}
