import { ProgrammePayerDetailView } from "@/components/consultant/billing/ProgrammeBillingDetailViews";
type Props = { params: Promise<{ payerId: string }> };
export default async function ProgrammePayerPage({ params }: Props) {
  const { payerId } = await params;
  return <ProgrammePayerDetailView payerId={payerId} />;
}
