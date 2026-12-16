"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/auth-context";
import { safeCareDestination, pendingCareDestination } from "@/lib/auth/care-destination";

export function PublicOnly({ children, allowAccountSwitch = false }: Readonly<{ children: React.ReactNode; allowAccountSwitch?: boolean }>) {
  const router = useRouter();
  const { status, user, getDefaultAuthenticatedRoute } = useAuth();

  useEffect(() => {
    if (status !== "authenticated" || !user) {
      return;
    }
    if (allowAccountSwitch) return;

    const next = safeCareDestination(new URLSearchParams(window.location.search).get("next")) ?? pendingCareDestination();
    router.replace(next || getDefaultAuthenticatedRoute());
  }, [allowAccountSwitch, getDefaultAuthenticatedRoute, router, status, user]);

  if (status === "loading") {
    return <div className="px-6 py-10 text-sm text-muted">Checking your session...</div>;
  }

  if (status === "authenticated" && user && !allowAccountSwitch) {
    return null;
  }

  return <>{children}</>;
}
