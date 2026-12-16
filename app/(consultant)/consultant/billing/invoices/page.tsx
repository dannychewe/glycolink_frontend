import { ProgrammeInvoiceManagement } from "@/components/consultant/billing/ProgrammeInvoiceManagement";
import { ProgrammeBillingTabs } from "@/components/consultant/billing/ProgrammeBillingTabs";
import { ProgrammePermissionGate } from "@/components/consultant/programmes/ProgrammePermissionGate";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantBillingInvoicesPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        eyebrow="Payment requests"
        title="Programme invoices"
        description="Search, review, and manage invoices for Naje Health care programmes."
        breadcrumbs={[
          { label: "Programme billing", href: "/consultant/billing" },
          { label: "Invoices" },
        ]}
      />
      <ProgrammeBillingTabs active="invoices" />
      <ProgrammePermissionGate permissions={["billing.manage"]}>
        <ProgrammeInvoiceManagement />
      </ProgrammePermissionGate>
    </Container>
  );
}
