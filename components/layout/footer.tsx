import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";

const linkClass =
  "inline-flex items-center text-sm text-text-secondary transition-colors hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500";

export function Footer() {
  return (
    <footer className="bg-surface-secondary">
      <Container className="py-12 sm:py-16">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-16">
          <div className="max-w-sm">
            <Link href="/" aria-label="Naje Health home" className="inline-flex">
              <Logo variant="horizontal" className="h-11 w-auto" />
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-6 text-text-secondary">
              Diabetes care with the Naje Health team, supporting you between appointments and beyond.
            </p>
            <a
              href="mailto:support@najehealth.com"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-800 transition-colors hover:text-primary-600"
            >
              Contact Naje Health <ArrowUpRight className="size-4" />
            </a>
          </div>

          <nav aria-label="Explore Naje Health" className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-ink">Explore</h2>
            <ul className="space-y-3">
              <li><Link href="/how-it-works" className={linkClass}>How it works</Link></li>
              <li><Link href="/our-team" className={linkClass}>Naje Health clinicians</Link></li>
              <li>
                <a
                  href="https://play.google.com/store/apps/details?id=com.najehealth.app"
                  target="_blank"
                  rel="noreferrer"
                  className={linkClass}
                >
                  Download the app
                </a>
              </li>
            </ul>
          </nav>

          <nav aria-label="Patient support" className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-ink">Patient support</h2>
            <ul className="space-y-3">
              <li><a href="mailto:support@najehealth.com" className={linkClass}>Email support</a></li>
              <li><Link href="/delete-account" className={linkClass}>Delete account</Link></li>
              <li><Link href="/medical-disclaimer" className={linkClass}>Medical notice</Link></li>
            </ul>
          </nav>

          <nav aria-label="Legal" className="space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-ink">Legal</h2>
            <ul className="space-y-3">
              <li><Link href="/privacy" className={linkClass}>Privacy</Link></li>
              <li><Link href="/terms" className={linkClass}>Terms of use</Link></li>
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-border pt-5 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Naje Health. All rights reserved.</p>
          <p>Diabetes care, connected.</p>
        </div>
      </Container>
    </footer>
  );
}
