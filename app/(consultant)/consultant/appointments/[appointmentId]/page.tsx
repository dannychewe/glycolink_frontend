import { ConsultantAppointmentDetail } from "@/components/consultant/appointments/GraphqlConsultantAppointmentsWorklist";

type ConsultantAppointmentDetailPageProps = {
  params: Promise<{ appointmentId: string }>;
};

export default async function ConsultantAppointmentDetailPage({ params }: ConsultantAppointmentDetailPageProps) {
  const { appointmentId } = await params;
  return <ConsultantAppointmentDetail appointmentId={appointmentId} />;
}
