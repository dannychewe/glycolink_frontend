import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function SectionHeading({
  title,
  description,
  icon: Icon,
  action,
  className,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2", className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon ? <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-700"><Icon className="size-[18px]" aria-hidden="true" /></span> : null}
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
          {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
