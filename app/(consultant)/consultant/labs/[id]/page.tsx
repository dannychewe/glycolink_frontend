import { ConsultantLabOrderDetail } from "@/components/consultant/labs/ConsultantLabOrderDetail";
import { Container } from "@/components/ui/container";

type ConsultantLabOrderPageProps = Readonly<{ params: Promise<{ id: string }> }>;

export default async function ConsultantLabOrderPage({ params }: ConsultantLabOrderPageProps) {
  const { id } = await params;
  return <Container className="space-y-6 py-2"><ConsultantLabOrderDetail labOrderId={id} /></Container>;
}
