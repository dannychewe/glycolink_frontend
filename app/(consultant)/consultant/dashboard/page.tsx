import { ConsultantDashboard } from "@/components/consultant/dashboard/ConsultantDashboard";
import { Button } from "@/components/ui/button";

export default function ConsultantDashboardPage() {
  const today = new Date().toLocaleDateString("en-ZM", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-0.5">
          <h1 className="text-2xl font-semibold text-ink">Your day at a glance</h1>
          <p className="text-sm text-muted">{today} · Consultations, patients and programme follow-ups</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button href="/consultant/programmes/setup" size="sm">New programme</Button>
          <Button href="/consultant/appointments" variant="secondary" size="sm">View schedule</Button>
        </div>
      </header>

      <ConsultantDashboard />
    </div>
  );
}
