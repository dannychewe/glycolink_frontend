import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { GraphqlLabsList } from "@/components/consultant/labs/GraphqlLabsList";

export default function ConsultantLabsPage() {
  return (
    <Container className="space-y-6 py-2">
      <PageHeader
        title="Lab reviews"
        description="Review uploaded results and follow up on critical findings."
      />

      <GraphqlLabsList />
    </Container>
  );
}
