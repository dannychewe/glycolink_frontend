import { Container } from "@/components/ui/container";
import { GraphqlEncounterSummary } from "@/components/consultant/consultations/GraphqlEncounterSummary";

type EncounterSummaryPageProps = Readonly<{
  params: Promise<{ encounterId: string }>;
}>;

export default async function EncounterSummaryPage({ params }: EncounterSummaryPageProps) {
  const { encounterId } = await params;

  return (
    <Container className="space-y-6 py-2">
      <GraphqlEncounterSummary encounterId={encounterId} />
    </Container>
  );
}
