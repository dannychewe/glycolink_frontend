import type { Metadata } from "next";
import { ApproachSection } from "@/components/public/ApproachSection";
import { CTASection } from "@/components/public/CTASection";
import { HeroSection } from "@/components/public/HeroSection";

export const metadata: Metadata = {
  title: "Naje Health | Diabetes Continuity Care",
  description:
    "Structured diabetes care with personalised plans, glucose monitoring, and clinical follow-up from Naje Health.",
};

export default function HomePage() {
  return (
    <div>
      <HeroSection />
      <ApproachSection />
      <CTASection />
    </div>
  );
}
