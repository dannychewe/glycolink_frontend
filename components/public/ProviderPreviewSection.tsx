"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@apollo/client";
import { ArrowRight, Star } from "lucide-react";
import { getGraphQLErrorCode } from "@/features/auth/auth-context";
import { PROVIDERS_QUERY } from "@/lib/providers/directory-graphql";
import { Container } from "@/components/ui/container";

type ProviderDirectoryData = {
  providers: {
    results: ProviderItem[];
    items: ProviderItem[];
  };
};

type ProviderItem = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  profilePictureUrl: string | null;
  eligible: boolean;
  averageRating: number | null;
  reviewCount: number;
  specialties: string[];
  subSpecialties: string[];
};

function initials(name: string) {
  return name
    .replace(/^Dr\.?\s*/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export function ProviderPreviewSection() {
  const { data, loading, error } = useQuery<ProviderDirectoryData>(PROVIDERS_QUERY, {
    variables: { page: 1, limit: 3 },
    fetchPolicy: "network-only",
  });

  const providers = useMemo(
    () => data?.providers?.results ?? data?.providers?.items ?? [],
    [data?.providers?.items, data?.providers?.results],
  );

  const code = getGraphQLErrorCode(error);
  const accessDenied =
    code === "TENANT_ACCESS_DENIED" ||
    code === "PROVIDER_ACCESS_DENIED" ||
    code === "AUTH_TOKEN_INVALID" ||
    code === "AUTH_TOKEN_EXPIRED" ||
    code === "UNAUTHENTICATED";

  return (
    <section className="bg-background py-16 sm:py-20 lg:py-24">
      <Container className="space-y-10 sm:space-y-12">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-700">
              Naje Health clinical team
            </p>
            <h2 className="font-display text-4xl font-medium leading-[1.12] tracking-tight text-ink sm:text-5xl">
              Meet our clinicians
            </h2>
            <p className="max-w-xl text-base leading-7 text-text-secondary sm:text-lg">
              Skilled health professionals bringing thoughtful, coordinated support to your
              diabetes care.
            </p>
          </div>
          <Link
            href="/our-team"
            className="group inline-flex w-fit items-center gap-2 text-sm font-semibold text-primary-800 transition-colors hover:text-primary-600"
          >
            Explore all clinicians
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {error ? (
          <p role="status" className="text-sm text-text-secondary">
            {accessDenied
              ? "Sign in to view clinician profiles."
              : "Clinician profiles are temporarily unavailable."}
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
          {loading
            ? Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-2xl bg-surface p-3"
                  aria-hidden="true"
                >
                  <div className="aspect-[4/3] animate-pulse rounded-xl bg-primary-50" />
                  <div className="space-y-3 px-2 pb-2 pt-5">
                    <div className="h-5 w-2/3 animate-pulse rounded bg-border" />
                    <div className="h-4 w-1/2 animate-pulse rounded bg-border" />
                  </div>
                </div>
              ))
            : null}

          {providers.map((provider) => {
            const photo = provider.profilePictureUrl ?? provider.avatarUrl;
            const specialty =
              provider.subSpecialties[0] ?? provider.specialties[0] ?? "Healthcare professional";

            return (
              <article key={provider.id} className="group min-w-0">
                <Link
                  href={`/our-team/${provider.id}`}
                  className="block h-full overflow-hidden rounded-2xl bg-surface p-3 shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                >
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-primary-100">
                    {photo ? (
                      <img
                        src={photo}
                        alt={provider.displayName}
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="flex size-full items-center justify-center font-display text-6xl text-primary-800"
                      >
                        {initials(provider.displayName)}
                      </div>
                    )}
                  </div>

                  <div className="px-2 pb-2 pt-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-xl font-semibold text-ink transition-colors group-hover:text-primary-700">
                          {provider.displayName}
                        </h3>
                        <p className="mt-1 line-clamp-1 text-sm font-medium text-text-secondary">
                          {specialty}
                        </p>
                      </div>
                      {provider.averageRating != null && provider.reviewCount > 0 ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warning-light px-2.5 py-1 text-xs font-semibold text-warning">
                          <Star className="size-3 fill-current" />
                          {provider.averageRating.toFixed(1)}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-5 flex min-h-8 items-center justify-between gap-3">
                      {provider.eligible ? (
                        <span className="rounded-full bg-success-light px-3 py-1 text-xs font-medium text-success">
                          Accepting patients
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary-800">
                        View profile
                        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>

        {!loading && !error && providers.length === 0 ? (
          <p className="rounded-xl bg-surface px-5 py-8 text-center text-sm text-text-secondary">
            No clinician profiles are available at this time.
          </p>
        ) : null}
      </Container>
    </section>
  );
}
