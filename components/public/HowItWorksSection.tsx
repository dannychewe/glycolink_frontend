import Link from "next/link";
import { ArrowRight, CalendarCheck2, ClipboardPlus, HeartPulse, UserRoundPlus } from "lucide-react";
import { Container } from "@/components/ui/container";
import { SectionLabel } from "@/components/public/SectionLabel";

const steps = [
  {
    icon: UserRoundPlus,
    title: "Start with your health history",
    description: "Share your diabetes history, treatment, and monitoring needs.",
  },
  {
    icon: CalendarCheck2,
    title: "Build a plan with the Naje Health team",
    description: "The Naje Health team sets goals, monitoring, and follow-up around your needs.",
  },
  {
    icon: ClipboardPlus,
    title: "Keep track between visits",
    description: "Log readings and see the guidance and tasks in your plan.",
  },
  {
    icon: HeartPulse,
    title: "Review progress together",
    description: "Naje Health clinicians can review your progress and follow up when needed.",
  },
];

export function HowItWorksSection() {
  return (
    <section className="bg-background py-16 sm:py-20 lg:py-24">
      <Container className="space-y-10 sm:space-y-12">
        <div className="max-w-2xl space-y-4">
          <SectionLabel index="03">How care works</SectionLabel>
          <h2 className="font-display text-3xl font-medium leading-tight text-ink sm:text-4xl">
            A clear path, with the Naje Health team alongside you.
          </h2>
          <p className="text-text-secondary">
            Diabetes care can feel difficult to manage between appointments. Naje Health connects
            your history, care plan, readings, and follow-up in one ongoing process.
          </p>
        </div>

        <ol className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {steps.map(({ icon: Icon, title, description }, index) => (
            <li key={title} className="flex gap-4">
              <div className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-700">
                <Icon className="size-5" strokeWidth={1.7} />
              </div>
              <div className="pt-0.5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary-700">
                  Step 0{index + 1}
                </p>
                <h3 className="font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-text-secondary">{description}</p>
              </div>
            </li>
          ))}
        </ol>
        <Link
          href="/how-it-works"
          className="group inline-flex items-center gap-2 text-sm font-semibold text-primary-800 transition-colors hover:text-primary-600"
        >
          See how care works
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </Container>
    </section>
  );
}
