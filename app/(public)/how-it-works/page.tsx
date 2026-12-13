import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ClipboardCheck,
  FileHeart,
  Stethoscope,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "How Naje Health Works | Diabetes Care, Connected",
  description:
    "See how the Naje Health team connects your diabetes history, care plan, glucose tracking, and clinical follow-up.",
};

const steps = [
  {
    number: "01",
    icon: FileHeart,
    title: "We start with your health story",
    description:
      "Share information about your diabetes, treatment, medicines, and monitoring. The Naje Health team uses this baseline to understand your needs and prepare your care.",
    detail: "Your history gives each next step more context.",
  },
  {
    number: "02",
    icon: ClipboardCheck,
    title: "The Naje Health team builds a plan with you",
    description:
      "Naje Health clinicians review your information and set out goals, monitoring expectations, and follow-up. Your plan can include daily tasks and the next steps agreed with the Naje Health team.",
    detail: "Clear guidance, shaped around your care programme.",
  },
  {
    number: "03",
    icon: Activity,
    title: "Keep track between appointments",
    description:
      "Use the Naje Health app to record glucose readings, follow your daily plan, and review trends over time. Your care information stays together in one place.",
    detail: "A simple way to keep up with your day-to-day care.",
  },
  {
    number: "04",
    icon: Stethoscope,
    title: "Stay connected to the Naje Health team",
    description:
      "Naje Health clinicians can review your progress and follow up. Book appointments, message the team, and keep consultation notes, tests, and treatment records connected to your care.",
    detail: "When a reading needs attention, configured thresholds can flag it for review by Naje Health clinicians.",
  },
];

const questions = [
  {
    question: "Is Naje Health only for booking appointments?",
    answer:
      "No. Appointments are one part of the service. Naje Health also supports care planning, glucose tracking, and follow-up between visits.",
  },
  {
    question: "What can I do in the mobile app?",
    answer:
      "You can log glucose readings, follow your care plan, review trends, and keep in touch with the Naje Health team. The options available to you depend on your care programme.",
  },
  {
    question: "Will an alert tell me what is wrong?",
    answer:
      "No. A reading flagged against configured thresholds is a prompt for Naje Health clinicians to review. It is not a diagnosis. If you feel unwell or need urgent help, contact a healthcare professional or local emergency services.",
  },
  {
    question: "Can I still speak with a clinician?",
    answer:
      "Yes. You can arrange appointments and, where available, video consultations with Naje Health clinicians.",
  },
];

const appViews = [
  {
    image: "/images/mobile app/naje-health-log-glucose-transparent.png",
    alt: "Naje Health app screen for recording a glucose reading and its context",
    eyebrow: "Record",
    title: "Log a reading with context.",
    description:
      "Save a glucose value and note whether it was fasting, before a meal, after a meal, or at bedtime.",
  },
  {
    image: "/images/mobile app/naje-health-todays-plan-checklist-transparent.png",
    alt: "Naje Health app showing today's care-plan checklist and completed tasks",
    eyebrow: "Follow your plan",
    title: "Know what is on today.",
    description:
      "See your daily care-plan tasks and keep track of what you have completed.",
  },
  {
    image: "/images/mobile app/naje-health-trends-transparent.png",
    alt: "Naje Health app showing glucose trends over seven days",
    eyebrow: "Review",
    title: "See readings over time.",
    description:
      "Review glucose patterns across different time periods and bring that context to follow-up.",
  },
  {
    image: "/images/mobile app/naje-health-video-call-transparent.png",
    alt: "Naje Health app video consultation with a clinician",
    eyebrow: "Stay connected",
    title: "Meet with Naje Health clinicians.",
    description:
      "Use video consultations, where available, to speak with the clinicians supporting your care.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="bg-background">
      <section className="overflow-hidden py-14 sm:py-20 lg:py-24">
        <Container className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1fr_0.85fr] lg:gap-16">
          <div className="max-w-2xl">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.18em] text-primary-700">
              How care works
            </p>
            <h1 className="font-display text-4xl font-medium leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-6xl">
              Diabetes care, connected between visits.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-text-secondary sm:text-lg sm:leading-8">
              Managing diabetes takes more than a single appointment. Naje Health brings your
              health history, care plan, glucose readings, and clinical follow-up into one
              connected journey.
            </p>
            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
              <Button
                href="https://play.google.com/store/apps/details?id=com.najehealth.app"
                size="lg"
                target="_blank"
                rel="noreferrer"
              >
                Download the app
              </Button>
              <a
                href="#care-journey"
                className="group inline-flex items-center gap-2 text-sm font-semibold text-primary-800 transition-colors hover:text-primary-600"
              >
                Follow the care journey
                <ArrowDown className="size-4 transition-transform group-hover:translate-y-1" />
              </a>
            </div>
            <p className="mt-8 text-sm text-text-muted">
              Care from the Naje Health team, with support between visits.
            </p>
          </div>

          <div className="relative mx-auto flex min-h-[420px] w-full max-w-[520px] items-center justify-center overflow-hidden rounded-[2rem] p-6 sm:min-h-[520px] sm:p-10">
            <div
              className="absolute inset-0 rounded-[2rem]"
              style={{ backgroundColor: "var(--color-primary-600)" }}
            />
            <div className="absolute -right-20 -top-24 size-72 rounded-full bg-white/10 blur-3xl" />
            <div className="relative z-10 flex w-full items-center justify-center">
              <div className="relative aspect-[0.46] w-[55%] max-w-[230px] drop-shadow-2xl">
                <Image
                  src="/images/mobile app/naje-health-home-transparent.png"
                  alt="Naje Health app home screen with glucose reading and care overview"
                  fill
                  priority
                  sizes="(max-width: 640px) 55vw, 230px"
                  className="object-contain"
                />
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section id="care-journey" className="scroll-mt-24 bg-surface py-16 sm:py-20 lg:py-24">
        <Container>
          <div className="mb-12 max-w-2xl space-y-4 sm:mb-16">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-700">
              Your care journey
            </p>
            <h2 className="font-display text-3xl font-medium leading-tight text-ink sm:text-4xl">
              One step at a time, with the Naje Health team.
            </h2>
            <p className="text-text-secondary">
              Your information, plan, and follow-up work together, so care can continue between
              appointments.
            </p>
          </div>

          <ol className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2">
            {steps.map(({ number, icon: Icon, title, description, detail }) => (
              <li key={number} className="flex gap-5 border-t border-border pt-6 sm:gap-7 sm:pt-8">
                <span className="font-display text-2xl text-primary-700">{number}</span>
                <div className="max-w-xl">
                  <span className="mb-4 grid size-11 place-items-center rounded-full bg-primary-50 text-primary-700">
                    <Icon className="size-5" strokeWidth={1.7} />
                  </span>
                  <h3 className="text-xl font-semibold text-ink">{title}</h3>
                  <p className="mt-3 leading-7 text-text-secondary">{description}</p>
                  <p className="mt-4 text-sm font-medium text-primary-800">{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="bg-background py-16 sm:py-20 lg:py-24">
        <Container>
          <div className="mb-10 max-w-2xl space-y-4 sm:mb-14">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-700">
              Inside the Naje Health app
            </p>
            <h2 className="font-display text-3xl font-medium leading-tight text-ink sm:text-4xl">
              Practical support for everyday diabetes care.
            </h2>
            <p className="text-text-secondary">
              A closer look at the tools that help you record, follow your plan, and stay connected
              with Naje Health clinicians.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6">
            {appViews.map(({ image, alt, eyebrow, title, description }, index) => (
              <article key={title} className="min-w-0 rounded-[1.75rem] bg-surface p-3 sm:p-4">
                <div
                  className="relative flex h-[390px] items-center justify-center overflow-hidden rounded-[1.25rem] sm:h-[430px]"
                  style={{ backgroundColor: "var(--color-primary-600)" }}
                >
                  <div className="relative h-[350px] w-[166px] drop-shadow-xl sm:h-[390px] sm:w-[185px]">
                    <Image
                      src={image}
                      alt={alt}
                      fill
                      sizes="(max-width: 640px) 166px, 185px"
                      className="object-contain"
                    />
                  </div>
                </div>
                <div className="px-3 pb-4 pt-5 sm:px-4 sm:pb-5">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs text-primary-700">0{index + 1}</span>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-700">
                      {eyebrow}
                    </p>
                  </div>
                  <h3 className="mt-3 text-xl font-semibold text-ink">{title}</h3>
                  <p className="mt-2 max-w-lg text-sm leading-6 text-text-secondary">
                    {description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-surface py-16 sm:py-20">
        <Container>
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-700">
              Common questions
            </p>
            <h2 className="mt-4 font-display text-3xl font-medium text-ink sm:text-4xl">
              Good to know
            </h2>
            <div className="mt-8 divide-y divide-border">
              {questions.map(({ question, answer }) => (
                <details key={question} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink marker:hidden">
                    {question}
                    <span className="text-xl font-normal text-primary-700 transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 max-w-2xl text-sm leading-7 text-text-secondary">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container>
          <div className="rounded-[2rem] px-6 py-10 text-white sm:px-10 sm:py-14" style={{ backgroundColor: "var(--color-primary-800)" }}>
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">
                Start your care journey
              </p>
              <h2 className="mt-4 font-display text-3xl font-medium leading-tight text-white sm:text-4xl">
                A more connected way to manage care, day by day.
              </h2>
              <p className="mt-4 leading-7 text-white/80">
                Get started with Naje Health and take the next step with our clinical team.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
                <Button
                  href="https://play.google.com/store/apps/details?id=com.najehealth.app"
                  variant="inverse"
                  size="lg"
                  target="_blank"
                  rel="noreferrer"
                >
                  Download the app
                </Button>
                <Link href="/our-team" className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10">
                  Meet Naje Health clinicians <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
