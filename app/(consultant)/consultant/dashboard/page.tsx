import { ConsultantDashboard } from "@/components/consultant/dashboard/ConsultantDashboard";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export default function ConsultantDashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Your day at a glance"
        description="Consultations, patients and programme follow-ups"
        className="border-0 px-1 pb-0"
        actions={(
          <>
            <Button href="/consultant/programmes/setup" size="sm">New programme</Button>
            <Button href="/consultant/appointments" variant="secondary" size="sm">View schedule</Button>
          </>
        )}
      />

      <ConsultantDashboard />
    </div>
  );
}
