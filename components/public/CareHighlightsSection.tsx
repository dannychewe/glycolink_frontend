import { Container } from "@/components/ui/container";

const highlights = [
  { title: "Personal care plans", text: "Goals and follow-up shaped around the individual" },
  { title: "Ongoing monitoring", text: "Relevant health information between appointments" },
  { title: "Coordinated teams", text: "Clinicians working from a shared care plan" },
];

export function CareHighlightsSection() {
  return (
    <section className="bg-primary-50 py-10 sm:py-12">
      <Container className="grid grid-cols-1 gap-8 sm:grid-cols-3 sm:gap-10">
        {highlights.map(({ title, text }) => (
          <div key={title} className="space-y-2">
            <div>
              <h2 className="text-lg font-semibold text-primary-900">{title}</h2>
              <p className="text-sm leading-6 text-text-secondary">{text}</p>
            </div>
          </div>
        ))}
      </Container>
    </section>
  );
}
