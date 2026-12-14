"use client";

import { useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useMobileMenu } from "@/hooks/use-mobile-menu";
import { useAuth } from "@/features/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils/cn";

const navItems = [
  { href: "/", label: "Home", exact: true },
  { href: "/how-it-works", label: "How it works", exact: false },
  { href: "/our-team", label: "Our team", exact: false },
];

export function Navbar() {
  const { isOpen, toggleMenu, closeMenu } = useMobileMenu();
  const [isPending, startTransition] = useTransition();
  const { isAuthenticated, user, logout, getDefaultAuthenticatedRoute } = useAuth();
  const pathname = usePathname();

  function handleLogout() {
    closeMenu();
    startTransition(() => {
      void logout().finally(() => window.location.replace("/login"));
    });
  }

  return (
    <header
      className="sticky top-0 z-50 border-0 shadow-none"
      style={{ backgroundColor: "var(--color-surface)" }}
    >
      <Container className="flex h-[72px] items-center justify-between gap-6">
        {/* Logo */}
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <Logo variant="horizontal" className="h-9 w-auto" />
        </Link>

        {/* Desktop nav links */}
        <nav className="hidden items-center gap-8 md:flex">
          {navItems.map(({ href, label, exact }) => {
            const isActive = exact ? pathname === href : (pathname ?? "").startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "text-primary-700"
                    : "text-text-secondary hover:text-ink",
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop auth actions */}
        <div className="hidden items-center gap-2 md:flex">
          {isAuthenticated && user ? (
            <>
              <Button href={getDefaultAuthenticatedRoute()} variant="secondary" size="sm">
                Dashboard
              </Button>
              <Button type="button" size="sm" onClick={handleLogout} disabled={isPending}>
                {isPending ? "Signing out…" : "Sign out"}
              </Button>
            </>
          ) : (
            <>
              <Button href="/login" variant="secondary" size="sm">
                Log in
              </Button>
              <Button
                href="https://play.google.com/store/apps/details?id=com.najehealth.app"
                size="sm"
                target="_blank"
                rel="noreferrer"
              >
                Get the app
              </Button>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-full border-0 bg-transparent text-ink transition-colors hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 md:hidden"
          onClick={toggleMenu}
          aria-label="Toggle navigation menu"
          aria-expanded={isOpen}
        >
          {isOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </Container>

      {/* Mobile menu */}
      <div
        className={cn(
          "overflow-hidden border-t border-border bg-surface transition-[max-height] duration-300 md:hidden",
          isOpen ? "max-h-96" : "max-h-0",
        )}
      >
        <Container className="flex flex-col gap-0.5 py-3">
          {navItems.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="rounded-xl px-3 py-2.5 text-sm font-medium text-text transition hover:bg-surface"
              onClick={closeMenu}
            >
              {label}
            </Link>
          ))}

          <div className="mt-2 flex flex-col gap-2 border-t border-border pt-3">
            {isAuthenticated && user ? (
              <>
                <Button href={getDefaultAuthenticatedRoute()} variant="secondary" fullWidth>
                  Dashboard
                </Button>
                <Button type="button" onClick={handleLogout} disabled={isPending} fullWidth>
                  {isPending ? "Signing out…" : "Sign out"}
                </Button>
              </>
            ) : (
              <>
                <Button href="/login" variant="secondary" fullWidth>
                  Log in
                </Button>
                <Button
                  href="https://play.google.com/store/apps/details?id=com.najehealth.app"
                  fullWidth
                  target="_blank"
                  rel="noreferrer"
                >
                  Get the app
                </Button>
              </>
            )}
          </div>
        </Container>
      </div>
    </header>
  );
}
