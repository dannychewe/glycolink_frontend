import type { Metadata } from "next";
import { GraphqlProviderDirectory } from "@/components/public/GraphqlProviderDirectory";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "Our Clinicians | Naje Health",
  description: "Meet the clinicians supporting diabetes care at Naje Health.",
};

export default function OurTeamPage() {
  return (
    <div className="bg-surface">
      <section className="py-14 sm:py-20">
        <Container>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-700">
            Naje Health
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-medium leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-6xl">
            Our clinicians
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-text-secondary sm:text-lg">
            Meet the clinicians supporting diabetes care at Naje Health.
          </p>
        </Container>
      </section>

      <section id="clinicians" className="py-12 sm:py-16 lg:py-20">
        <Container>
          <GraphqlProviderDirectory />
        </Container>
      </section>
    </div>
  );
}
