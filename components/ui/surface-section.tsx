import * as React from "react";
import { cn } from "@/lib/utils/cn";

/** White work surface for a focused group of related content. */
export function SurfaceSection({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn(
        "min-w-0 rounded-2xl bg-white p-5 sm:p-6",
        className,
      )}
      {...props}
    />
  );
}
