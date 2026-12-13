import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export function HeroSection() {
  return (
    <section className="bg-surface py-12 sm:py-16 lg:py-20">
      <Container className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="max-w-2xl space-y-7">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-700">
            Diabetes continuity care
          </p>

          <div className="space-y-5">
            <h1 className="font-display text-5xl font-medium leading-[1.08] tracking-tight text-ink sm:text-6xl lg:text-[4.25rem]">
              Diabetes care, with continuity.
            </h1>
            <p className="max-w-xl text-lg leading-8 text-text-secondary">
              Naje Health brings your care plan, glucose monitoring, and clinical follow-up together,
              so you and the Naje Health team can make informed decisions at every step.
            </p>
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row">
            <Button href="/how-it-works" size="lg" className="rounded-md px-6">
              Discover our approach <ArrowRight className="size-4" />
            </Button>
            <Button href="/our-team" variant="secondary" size="lg" className="rounded-md px-6">
              Meet our clinicians
            </Button>
          </div>

          <p className="max-w-lg text-sm leading-6 text-text-secondary">
            Thoughtful support for life with diabetes, between appointments and beyond.
          </p>
        </div>

        <div className="relative min-h-[360px] overflow-hidden rounded-lg bg-primary-100 sm:min-h-[460px] lg:min-h-[540px]">
          <Image
            src="/images/naje-clinician-hero.png"
            alt="Illustrative portrait of a healthcare professional in a bright consultation room"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover object-[68%_center]"
          />
          <span className="absolute bottom-3 right-3 bg-surface/85 px-2 py-1 text-[11px] text-text-secondary">
            Illustrative image
          </span>
        </div>
      </Container>
    </section>
  );
}
