import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function IconLink({
  href,
  label,
  icon: Icon,
  count = 0,
  countTone = "primary",
  className,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  count?: number;
  countTone?: "primary" | "teal";
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={count > 0 ? `${count} unread ${label.toLowerCase()}` : label}
      className={cn(
        "relative inline-flex size-10 items-center justify-center rounded-xl bg-slate-50 text-slate-600 transition hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        className,
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
      {count > 0 ? (
        <span className={cn(
          "absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white",
          countTone === "primary" ? "bg-primary" : "bg-wellness",
        )}>
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}
