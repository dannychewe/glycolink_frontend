import { SupplementalTemplateManager } from "@/components/consultant/pcq/PCQTemplateManager";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantSupplementalTemplatesPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader title="Supplemental templates" description="Manage shared Naje Health questionnaires used for follow-up workflows." />
      <Button href="/consultant/pcq" variant="secondary">Back to baseline templates</Button>
      <SupplementalTemplateManager />
    </Container>
  );
}
