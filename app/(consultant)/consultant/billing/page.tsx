import { ProgrammeBillingOverview } from "@/components/consultant/billing/ProgrammeBillingOverview";
import { ProgrammeBillingTabs } from "@/components/consultant/billing/ProgrammeBillingTabs";
import {
  ProgrammePermissionGate,
} from "@/components/consultant/programmes/ProgrammePermissionGate";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantBillingPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        title="Programme billing"
        description="Review collections, outstanding balances, billing setup, and care entitlements."
      />
      <ProgrammeBillingTabs active="overview" />

      <ProgrammePermissionGate permissions={["billing.view"]}>
        <ProgrammeBillingOverview />
      </ProgrammePermissionGate>
    </Container>
  );
}
