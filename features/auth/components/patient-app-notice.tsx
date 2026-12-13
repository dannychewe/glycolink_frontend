"use client";

import { useState } from "react";
import Image from "next/image";
import { Smartphone, X } from "lucide-react";

export function PatientAppNotice() {
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) return null;

  return (
    <aside
      aria-label="Patient app notice"
      className="mb-5 flex items-start gap-3 rounded-2xl border p-4 sm:gap-4 sm:p-5"
      style={{
        backgroundColor: "var(--color-primary-50)",
        borderColor: "var(--color-primary-200)",
      }}
    >
      <span
        className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-full"
        style={{ backgroundColor: "var(--color-surface)", color: "var(--color-primary-700)" }}
        aria-hidden="true"
      >
        <Smartphone className="size-5" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">Patients, continue in the Naje Health app</p>
        <p className="mt-1 text-sm leading-6 text-text-secondary">
          Patient sign-in has moved to the app. Download Naje Health from Google Play to sign in and
          continue your care.
        </p>
        <a
          href="https://play.google.com/store/apps/details?id=com.najehealth.app"
          target="_blank"
          rel="noreferrer"
          aria-label="Download Naje Health from Google Play"
          className="mt-3 inline-flex transition-opacity hover:opacity-85"
        >
          <Image
            src="/img/play-store.svg"
            alt="Get it on Google Play"
            width={153}
            height={45}
            className="h-auto w-[153px]"
          />
        </a>
      </div>

      <button
        type="button"
        onClick={() => setIsVisible(false)}
        aria-label="Dismiss patient app notice"
        className="grid size-9 shrink-0 place-items-center rounded-full text-text-muted transition-colors hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        <X className="size-4" />
      </button>
    </aside>
  );
}
