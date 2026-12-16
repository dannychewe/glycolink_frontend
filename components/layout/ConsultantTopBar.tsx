"use client";

import Link from "next/link";
import { Bell, Menu, MessageSquareText } from "lucide-react";
import { IconLink } from "@/components/ui/icon-link";

export type ConsultantTopBarProps = {
  dateLabel: string;
  greeting: string;
  displayName: string | null;
  initials: string;
  avatarUrl: string | null;
  unreadMessages: number;
  unreadNotifications: number;
  onMenuClick: () => void;
};

export function ConsultantTopBar({
  dateLabel,
  greeting,
  displayName,
  initials,
  avatarUrl,
  unreadMessages,
  unreadNotifications,
  onMenuClick,
}: ConsultantTopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 md:px-8">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-600 transition hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 md:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 flex-1 items-center">
          <span className="hidden text-sm font-medium text-slate-500 md:block">{dateLabel}</span>
        </div>

        <nav aria-label="Quick links" className="flex shrink-0 items-center gap-2">
          <IconLink href="/consultant/messages" label="Messages" icon={MessageSquareText} count={unreadMessages} countTone="primary" />
          <IconLink href="/consultant/notifications" label="Notifications" icon={Bell} count={unreadNotifications} countTone="teal" />
          <Link href="/consultant/profile" className="ml-1 flex items-center gap-2 rounded-xl px-2 py-1.5 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
            <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {avatarUrl ? <img src={avatarUrl} alt="" className="size-full object-cover" /> : initials}
            </span>
            {displayName ? (
              <span className="hidden flex-col gap-1 text-left leading-none md:flex">
                <span className="text-xs font-semibold text-ink">{displayName}</span>
                <span className="text-[10px] text-muted">{greeting}</span>
              </span>
            ) : null}
          </Link>
        </nav>
      </div>
    </header>
  );
}
