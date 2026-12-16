import { ConsultantPaymentDetail } from "@/components/consultant/payments/ProviderAppointmentPayments";

type ConsultantPaymentDetailPageProps = {
  params: Promise<{ paymentId: string }>;
};

export default async function ConsultantPaymentDetailPage({ params }: ConsultantPaymentDetailPageProps) {
  const { paymentId } = await params;
  return <ConsultantPaymentDetail paymentId={paymentId} />;
}
