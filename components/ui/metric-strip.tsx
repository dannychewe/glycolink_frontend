import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type MetricTone = "primary" | "teal" | "violet" | "warning" | "success";

const toneStyles: Record<MetricTone, string> = {
  primary: "bg-primary/10 text-primary",
  teal: "bg-wellness-light text-wellness",
  violet: "bg-violet-100 text-violet-700",
  warning: "bg-warning/10 text-warning",
  success: "bg-success/10 text-success",
};

export function MetricStrip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <dl className={cn("grid gap-4 sm:grid-cols-2 xl:grid-cols-4", className)}>
      {children}
    </dl>
  );
}

export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = "primary",
  href,
}: {
  label: string;
  value: React.ReactNode;
  detail: React.ReactNode;
  icon: LucideIcon;
  tone?: MetricTone;
  href?: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl bg-white px-5 py-4 transition-colors hover:bg-slate-50">
      <div className="flex items-center justify-between gap-3">
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", toneStyles[tone])}>
            <Icon className="size-[18px]" aria-hidden="true" />
        </span>
        {href ? (
          <Link href={href} aria-label={`Open ${label}`} className="flex size-8 shrink-0 items-center justify-center rounded-full bg-background text-muted transition hover:bg-primary/10 hover:text-primary">
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      <dt className="mt-3 text-sm font-medium text-text-secondary">{label}</dt>
      <dd className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span className="text-3xl font-semibold leading-none tabular-nums tracking-tight text-ink">{value}</span>
        <span className="text-xs leading-5 text-muted">{detail}</span>
      </dd>
    </div>
  );
}
