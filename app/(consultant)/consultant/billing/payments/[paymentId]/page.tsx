import { ProgrammePaymentDetailView } from "@/components/consultant/billing/ProgrammeBillingDetailViews";
type Props = { params: Promise<{ paymentId: string }> };
export default async function ProgrammePaymentPage({ params }: Props) {
  const { paymentId } = await params;
  return <ProgrammePaymentDetailView paymentId={paymentId} />;
}
