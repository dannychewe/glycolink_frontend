import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { PCQTemplateManager } from "@/components/consultant/pcq/PCQTemplateManager";

export default function ConsultantPCQPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        title="Baseline templates"
        description="Review the shared Naje Health baseline questionnaire and suggest questions for admin review."
      />

      <PCQTemplateManager />
    </Container>
  );
}
