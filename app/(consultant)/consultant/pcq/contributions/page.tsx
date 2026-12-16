import { MyContributions } from "@/components/consultant/pcq/PCQTemplateManager";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantPCQContributionsPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader title="Question suggestions" description="Track review status for questions you suggested for the shared baseline." />
      <Button href="/consultant/pcq" variant="secondary">Back to baseline templates</Button>
      <MyContributions />
    </Container>
  );
}
