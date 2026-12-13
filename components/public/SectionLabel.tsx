import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type SectionLabelProps = {
  index: string;
  children: ReactNode;
  className?: string;
};

export function SectionLabel({ index, children, className }: SectionLabelProps) {
  return (
    <div data-section-index={index} className={cn("flex items-center gap-3", className)}>
      <span aria-hidden="true" className="h-px w-7 bg-primary-500" />
      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-800">
        {children}
      </span>
    </div>
  );
}
