"use client";

import Link from "next/link";
import { useAuth } from "@/features/auth/auth-context";
import { hasProgrammePermission } from "@/lib/programmes/permissions";

const tabs = [
  {
    key: "overview",
    label: "Overview",
    href: "/consultant/billing",
    permission: "billing.view",
  },
  {
    key: "prices",
    label: "Prices",
    href: "/consultant/billing/prices",
    permission: "billing.manage",
  },
  {
    key: "payers",
    label: "Payers",
    href: "/consultant/billing/payers",
    permission: "billing.manage",
  },
  {
    key: "invoices",
    label: "Invoices",
    href: "/consultant/billing/invoices",
    permission: "billing.manage",
  },
  {
    key: "payments",
    label: "Payments",
    href: "/consultant/billing/payments",
    permission: "billing.view",
  },
] as const;

export function ProgrammeBillingTabs({
  active,
}: {
  active: (typeof tabs)[number]["key"];
}) {
  const { user } = useAuth();
  const visibleTabs = tabs.filter((tab) =>
    hasProgrammePermission(user, tab.permission),
  );

  return (
    <nav
      aria-label="Programme billing"
      className="overflow-x-auto rounded-xl bg-slate-100 p-1"
    >
      <div className="flex min-w-max items-center gap-1">
        {visibleTabs.map((tab) => {
          const selected = tab.key === active;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={selected ? "page" : undefined}
              className={`inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-medium transition-colors ${selected ? "bg-white font-semibold text-primary" : "text-slate-600 hover:bg-white/70 hover:text-slate-900"}`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
