"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  Building2,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  CreditCard,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  MessageSquareText,
  Pill,
  Settings,
  SlidersHorizontal,
  Stethoscope,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  consultantMainNavigation,
  consultantMoreNavigation,
  consultantSecondaryNavigation,
  type ConsultantNavigationItem,
} from "@/lib/navigation/consultant-navigation";
import { useAuth } from "@/features/auth/auth-context";
import { canAccessConsultantRoute } from "@/lib/programmes/permissions";
import { LogoutButton } from "@/components/layout/LogoutButton";
import { Logo } from "@/components/ui/logo";

type ConsultantSidebarProps = Readonly<{
  className?: string;
  onNavigate?: () => void;
}>;

const navigationIcons: Record<ConsultantNavigationItem["icon"], LucideIcon> = {
  dashboard: LayoutDashboard,
  appointments: CalendarDays,
  patients: UsersRound,
  consultations: Stethoscope,
  prescriptions: Pill,
  labs: FlaskConical,
  monitoring: Activity,
  organization: Building2,
  programmes: HeartPulse,
  billing: CreditCard,
  pcq: ClipboardCheck,
  messages: MessageSquareText,
  notifications: Bell,
  availability: CalendarClock,
  profile: UserRound,
  "clinical-rules": SlidersHorizontal,
  settings: Settings,
};

function NavIcon({ icon, isActive }: { icon: ConsultantNavigationItem["icon"]; isActive: boolean }) {
  const Icon = navigationIcons[icon];
  return (
    <span className={cn(
      "flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors",
      isActive
        ? "bg-white/15 text-white"
        : "bg-slate-100 text-slate-500 group-hover:bg-primary/10 group-hover:text-primary",
    )}
      style={isActive ? { backgroundColor: "rgba(255,255,255,0.18)", color: "#ffffff" } : undefined}
    >
      <Icon className="size-[18px]" strokeWidth={1.9} aria-hidden="true" />
    </span>
  );
}

export function ConsultantSidebar({ className, onNavigate }: ConsultantSidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const isNajeAdmin = Boolean(
    user?.isStaff || user?.isSuperuser || user?.clinicAccess?.memberships?.some(
      (membership) => membership.scope === "tenant" && membership.status === "active" && ["owner", "admin"].includes((membership.role ?? "").toLowerCase()),
    ),
  );
  const mainNavigation = consultantMainNavigation
    .filter((item) => item.href !== "/consultant/consultants" || isNajeAdmin)
    .filter((item) => canAccessConsultantRoute(user, item.href));
  const moreNavigation = consultantMoreNavigation.filter((item) => canAccessConsultantRoute(user, item.href));
  const secondaryNavigation = consultantSecondaryNavigation.filter((item) => canAccessConsultantRoute(user, item.href));
  const currentPath = (pathname ?? "").replace(/\/+$/, "");
  const activeHref = [...mainNavigation, ...moreNavigation, ...secondaryNavigation]
    .filter((item) => currentPath === item.href || currentPath.startsWith(`${item.href}/`))
    .sort((left, right) => right.href.length - left.href.length)[0]?.href;
  const moreIsActive = moreNavigation.some((item) => item.href === activeHref);
  const practiceIsActive = secondaryNavigation.some((item) => item.href === activeHref);

  const renderLinks = (items: ConsultantNavigationItem[]) => items.map((item) => {
    const isActive = activeHref === item.href;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "group flex items-center gap-3 rounded-2xl px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          isActive
            ? "bg-primary text-white"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
        )}
        style={isActive ? { backgroundColor: "var(--color-primary-600)", color: "#ffffff" } : undefined}
      >
        <NavIcon icon={item.icon} isActive={isActive} />
        <span className="min-w-0 truncate">{item.label}</span>
      </Link>
    );
  });

  const groupHeading = "px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400";
  const groupSummary = "flex cursor-pointer list-none items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold transition-colors [&::-webkit-details-marker]:hidden";

  return (
    <aside className={cn("flex h-full w-full flex-col bg-white", className)}>
      <div className="px-5 pb-4 pt-5">
        <Link href="/consultant/dashboard" onClick={onNavigate} className="inline-flex items-center rounded-xl py-1 transition-opacity hover:opacity-85">
          <Logo variant="horizontal" className="h-8 w-auto" />
        </Link>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        <div className="space-y-2.5">
          <p className={groupHeading}>Care</p>
          <nav className="space-y-1" aria-label="Care navigation">{renderLinks(mainNavigation)}</nav>
        </div>

        {moreNavigation.length ? (
          <details className="group space-y-1" open={moreIsActive}>
            <summary className={cn(groupSummary, moreIsActive ? "bg-primary/10 text-primary-800" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800")}>
              <span>More tools</span>
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <nav className="space-y-1" aria-label="More tools">{renderLinks(moreNavigation)}</nav>
          </details>
        ) : null}

        {secondaryNavigation.length ? (
          <details className="group space-y-1" open={practiceIsActive}>
            <summary className={cn(groupSummary, practiceIsActive ? "bg-primary/10 text-primary-800" : "text-slate-500 hover:bg-slate-100 hover:text-slate-800")}>
              <span>My practice</span>
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <nav className="space-y-1" aria-label="My practice">{renderLinks(secondaryNavigation)}</nav>
          </details>
        ) : null}
      </div>

      <div className="p-3 pt-2">
        <LogoutButton />
      </div>
    </aside>
  );
}
