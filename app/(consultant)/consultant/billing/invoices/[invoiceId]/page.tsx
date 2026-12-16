import { ProgrammeInvoiceDetailView } from "@/components/consultant/billing/ProgrammeBillingDetailViews";
type Props = { params: Promise<{ invoiceId: string }> };
export default async function ProgrammeInvoicePage({ params }: Props) {
  const { invoiceId } = await params;
  return <ProgrammeInvoiceDetailView invoiceId={invoiceId} />;
}
