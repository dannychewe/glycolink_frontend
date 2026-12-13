import Image from "next/image";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Logo } from "@/components/ui/logo";

type AuthCardProps = Readonly<{
  title: string;
  description?: string;
  notice?: string;
  children: React.ReactNode;
}>;

export function AuthCard({ title, description, notice, children }: AuthCardProps) {
  return (
    <div className="flex min-h-[calc(100vh-4.5rem)] items-center bg-background px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-[2rem] bg-surface shadow-soft lg:grid-cols-[0.92fr_1.08fr]">
        <section className="relative min-h-[220px] overflow-hidden bg-primary-900 sm:min-h-[260px] lg:min-h-[640px]">
          <Image
            src="/images/naje-clinician-hero.png"
            alt=""
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 40vw"
            className="object-cover object-[68%_center]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-primary-900/85 via-primary-900/10 to-primary-900/10" />
          <Link
            href="/"
            aria-label="Naje Health home"
            className="absolute left-5 top-5 inline-flex rounded-xl bg-white px-3 py-2 sm:left-7 sm:top-7"
          >
            <Logo variant="horizontal" className="h-7 w-auto" />
          </Link>
          <div className="absolute inset-x-5 bottom-5 text-white sm:inset-x-8 sm:bottom-8 lg:inset-x-10 lg:bottom-10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">
              Naje Health
            </p>
            <p className="mt-2 max-w-sm font-display text-2xl font-medium leading-tight sm:text-3xl lg:text-4xl">
              Thoughtful diabetes care, with continuity.
            </p>
          </div>
        </section>

        <div className="flex items-center justify-center px-5 py-8 sm:px-9 sm:py-12 lg:px-12 lg:py-14">
          <div className="w-full max-w-md">
            {notice ? (
              <div className="mb-6 flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3 text-sm text-warning">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{notice}</span>
              </div>
            ) : null}

            <Card className="border-0 bg-transparent shadow-none">
              <CardHeader className="px-0 pb-6 pt-0">
                <h1 className="font-display text-3xl font-medium leading-tight tracking-tight text-ink sm:text-4xl">
                  {title}
                </h1>
                {description ? (
                  <p className="mt-2 text-sm leading-6 text-text-secondary">{description}</p>
                ) : null}
              </CardHeader>
              <CardContent className="px-0 pb-0">{children}</CardContent>
            </Card>

            <p className="mt-8 text-center text-xs text-text-muted">
              Need help?{" "}
              <a className="font-medium text-primary-800 hover:underline" href="mailto:support@najehealth.com">
                Contact Naje Health
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
