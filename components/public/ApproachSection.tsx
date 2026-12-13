import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  TrendingUp,
  UsersRound,
} from "lucide-react";
import { Container } from "@/components/ui/container";

const appFeatures = [
  {
    icon: Activity,
    title: "Keep readings together",
    description: "Record glucose and review recent patterns over time.",
  },
  {
    icon: ClipboardCheck,
    title: "Know what comes next",
    description: "Keep your care plan, goals, and daily guidance close at hand.",
  },
  {
    icon: TrendingUp,
    title: "Bring context to follow-up",
    description: "Keep health details and readings ready for care conversations.",
  },
  {
    icon: CalendarDays,
    title: "Stay connected to the Naje Health team",
    description: "Keep appointments and follow-up conversations in view.",
  },
];

function PhoneScreen({
  src,
  alt,
  className,
}: Readonly<{ src: string; alt: string; className: string }>) {
  return (
    <div className={`relative aspect-[0.46] w-full max-w-[215px] ${className}`}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(max-width: 768px) 40vw, 215px"
        className="object-contain drop-shadow-xl"
      />
    </div>
  );
}

export function ApproachSection() {
  return (
    <section className="overflow-hidden bg-background py-16 sm:py-20 lg:py-24">
      <Container className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div className="space-y-8">
          <div className="max-w-xl space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-700">
              The Naje Health approach
            </p>
            <h2 className="font-display text-4xl font-medium leading-[1.12] tracking-tight text-ink sm:text-5xl">
              Diabetes care doesn’t happen in one appointment.
            </h2>
            <p className="text-base leading-7 text-text-secondary sm:text-lg sm:leading-8">
              Between visits, readings, treatment details, and follow-up can be hard to keep
              together. Naje Health brings your health history, glucose tracking, care plan, and
              clinical follow-up from the Naje Health team into one connected journey. That makes
              it easier to keep track of what’s happening and what comes next.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {appFeatures.map(({ icon: Icon, title, description }) => (
              <article key={title} className="rounded-xl bg-surface p-4 sm:p-5">
                <span className="mb-3 grid size-10 place-items-center rounded-xl bg-primary-50 text-primary-700">
                  <Icon className="size-5" strokeWidth={1.8} />
                </span>
                <h3 className="font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-text-secondary">{description}</p>
              </article>
            ))}
          </div>

          <div className="flex flex-col items-start gap-5 pt-1 sm:flex-row sm:items-center sm:gap-6">
            <a
              href="https://play.google.com/store/apps/details?id=com.najehealth.app"
              target="_blank"
              rel="noreferrer"
              aria-label="Download Naje Health from Google Play"
              className="transition-opacity hover:opacity-85"
            >
              <Image
                src="/img/play-store.svg"
                alt="Get it on Google Play"
                width={180}
                height={53}
                className="h-auto w-[180px]"
              />
            </a>
            <Link
              href="/how-it-works"
              className="group inline-flex items-center gap-2 text-sm font-semibold text-primary-800 transition-colors hover:text-primary-600"
            >
              Explore how care works
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>

        <div
          className="relative mx-auto grid h-[480px] w-full max-w-[620px] grid-rows-[auto_1fr] overflow-hidden rounded-[2rem] p-5 sm:h-[560px] sm:p-8"
          style={{ backgroundColor: "var(--color-primary-600)" }}
        >
          <div className="relative z-10 flex items-center gap-2 text-sm font-semibold text-white">
            <UsersRound className="size-4" />
            Your care, in one app
          </div>
          <div className="grid min-h-0 grid-cols-2 items-center justify-items-center gap-2 sm:gap-4">
            <PhoneScreen
              src="/images/mobile app/naje-health-home-transparent.png"
              alt="Naje Health app home screen with a glucose reading and care overview"
              className="z-10"
            />
            <PhoneScreen
              src="/images/mobile app/naje-health-todays-plan-checklist-transparent.png"
              alt="Naje Health app showing today's care-plan checklist and progress"
              className="z-20"
            />
          </div>
        </div>
      </Container>
    </section>
  );
}
