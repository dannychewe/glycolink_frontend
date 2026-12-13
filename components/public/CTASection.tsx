import Link from "next/link";
import { Activity, ArrowRight, ClipboardCheck, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

const journey = [
  { icon: ClipboardCheck, label: "Your health history", note: "A clearer starting point" },
  { icon: Activity, label: "Your day-to-day care", note: "Readings and a plan in view" },
  { icon: Stethoscope, label: "Naje Health follow-up", note: "Clinicians alongside you" },
];

export function CTASection() {
  return (
    <section
      className="relative overflow-hidden py-16 sm:py-20 lg:py-24"
      style={{ backgroundColor: "var(--color-primary-900)" }}
    >
      <div className="pointer-events-none absolute -right-40 -top-48 size-[34rem] rounded-full bg-primary-500/20 blur-3xl" />
      <Container className="relative grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.05fr_0.75fr] lg:gap-20">
        <div className="max-w-2xl">
            <p
              className="text-xs font-semibold uppercase tracking-[0.2em]"
              style={{ color: "var(--color-primary-200)" }}
            >
            Care that continues between visits
          </p>
          <h2 className="mt-5 font-display text-4xl font-medium leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Your next step, with Naje Health.
          </h2>
          <p className="mt-5 max-w-xl text-base leading-7 text-white/75 sm:text-lg sm:leading-8">
            Bring your readings, care plan, and clinical follow-up together with the Naje Health
            team.
          </p>
          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
            <Button
              href="https://play.google.com/store/apps/details?id=com.najehealth.app"
              variant="inverse"
              size="lg"
              className="px-6"
              target="_blank"
              rel="noreferrer"
            >
              Download the app <ArrowRight className="size-4" />
            </Button>
            <Link
              href="/how-it-works"
              className="inline-flex h-12 items-center justify-center rounded-lg px-4 text-sm font-semibold text-white/90 transition-colors hover:bg-white/10 hover:text-white"
            >
              See how care works
            </Link>
          </div>
        </div>

        <div className="relative rounded-[1.75rem] bg-white p-6 shadow-2xl shadow-black/15 sm:p-8">
          <div className="mb-7 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-700">
                Naje Health
              </p>
              <h3 className="mt-2 text-lg font-semibold text-ink">A connected care journey</h3>
            </div>
            <span className="grid size-11 place-items-center rounded-full bg-primary-50 text-primary-700">
              <Activity className="size-5" />
            </span>
          </div>

          <ol className="space-y-0">
            {journey.map(({ icon: Icon, label, note }, index) => (
              <li key={label} className="relative flex gap-4 pb-6 last:pb-0">
                {index < journey.length - 1 && (
                  <span className="absolute left-5 top-11 h-[calc(100%-1.5rem)] w-px bg-primary-100" />
                )}
                <span className="relative z-10 grid size-10 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-700">
                  <Icon className="size-[18px]" strokeWidth={1.8} />
                </span>
                <span className="pt-0.5">
                  <span className="block text-sm font-semibold text-ink">{label}</span>
                  <span className="mt-1 block text-sm text-text-secondary">{note}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}
