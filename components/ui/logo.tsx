import { cn } from "@/lib/utils/cn";

type LogoProps = Readonly<{
  className?: string;
  /** Kept for existing layouts; both variants use the official wordmark asset. */
  variant?: "stacked" | "horizontal";
}>;

const SRC: Record<NonNullable<LogoProps["variant"]>, string> = {
  stacked: "/img/wordmark.svg",
  horizontal: "/img/wordmark.svg",
};

/**
 * Naje Health wordmark. Rendered as a plain <img> (not next/image) to avoid the
 * SVG optimizer config, matching this codebase's existing convention for local SVGs.
 */
export function Logo({ className, variant = "stacked" }: LogoProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- avoids next/image SVG/remote config
    <img
      src={SRC[variant]}
      alt="Naje Health"
      className={cn("block h-8 w-auto shrink-0 self-start align-top", className)}
    />
  );
}
