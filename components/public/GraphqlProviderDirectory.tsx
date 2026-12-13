"use client";

import { useState } from "react";
import { useQuery } from "@apollo/client";
import Link from "next/link";
import { ArrowRight, UserRound } from "lucide-react";
import { getGraphQLErrorCode } from "@/features/auth/auth-context";
import { PROVIDERS_QUERY } from "@/lib/providers/directory-graphql";

type ProviderDirectoryData = {
  providers: {
    total: number;
    page: number;
    limit: number;
    results: ProviderItem[];
    items: ProviderItem[];
  };
};

type ProviderItem = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  profilePictureUrl: string | null;
  specialties: string[];
  subSpecialties: string[];
  bio: string | null;
};

const pageSize = 12;

export function GraphqlProviderDirectory() {
  const [page, setPage] = useState(1);
  const { data, loading, error } = useQuery<ProviderDirectoryData>(PROVIDERS_QUERY, {
    variables: { page, limit: pageSize },
    fetchPolicy: "network-only",
  });

  const code = getGraphQLErrorCode(error);
  const providers = data?.providers?.results ?? data?.providers?.items ?? [];
  const total = data?.providers?.total ?? 0;
  const accessDenied =
    code === "TENANT_ACCESS_DENIED" ||
    code === "PROVIDER_ACCESS_DENIED" ||
    code === "AUTH_TOKEN_INVALID" ||
    code === "AUTH_TOKEN_EXPIRED" ||
    code === "UNAUTHENTICATED";
  const firstResult = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastResult = Math.min(page * pageSize, total);

  return (
    <div className="space-y-7">
      {error ? (
        <div className="rounded-2xl bg-surface px-5 py-4 text-sm text-text-secondary">
          {accessDenied
            ? "Sign in to view Naje Health clinician profiles."
            : "Clinician profiles are temporarily unavailable. Please try again."}
        </div>
      ) : null}

      {!error && total > pageSize ? (
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            className="rounded-full px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-primary-50 hover:text-primary-800 disabled:cursor-not-allowed disabled:opacity-40"
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            Previous
          </button>
          <span className="text-xs tabular-nums text-text-muted">
            {firstResult}–{lastResult} of {total}
          </span>
          <button
            type="button"
            className="rounded-full px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-primary-50 hover:text-primary-800 disabled:cursor-not-allowed disabled:opacity-40"
            disabled={loading || lastResult >= total}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 sm:gap-6">
        {providers.map((provider) => {
          const photo = provider.profilePictureUrl ?? provider.avatarUrl;
          const specialty = provider.subSpecialties[0] ?? provider.specialties[0];

          return (
            <article key={provider.id} className="group min-w-0">
              <Link
                href={`/our-team/${provider.id}`}
                className="block rounded-[1.5rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-4"
              >
                <div
                  className="relative aspect-[4/3] overflow-hidden rounded-[1.5rem]"
                  style={{ backgroundColor: photo ? "var(--color-primary-100)" : "var(--color-primary-600)" }}
                >
                  {photo ? (
                    <img
                      src={photo}
                      alt={`${provider.displayName} profile`}
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.025]"
                    />
                  ) : (
                    <div className="grid size-full place-items-center" aria-hidden="true">
                      <UserRound
                        className="size-20"
                        style={{ color: "var(--color-text-inverse)" }}
                        strokeWidth={1.15}
                      />
                    </div>
                  )}
                </div>
                <div
                  className="relative mx-3 -mt-10 rounded-[1.2rem] p-4 transition-transform duration-200 group-hover:-translate-y-1 sm:mx-4 sm:p-5"
                  style={{ backgroundColor: "var(--color-surface)" }}
                >
                  {specialty ? (
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-700">
                      {specialty}
                    </p>
                  ) : null}
                  <h2 className="mt-2 break-words font-display text-2xl font-medium leading-tight tracking-tight text-ink">
                    {provider.displayName}
                  </h2>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-primary-800">View profile</span>
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-800 transition-colors group-hover:bg-primary-600 group-hover:text-white">
                      <ArrowRight className="size-4" />
                    </span>
                  </div>
                </div>
              </Link>
            </article>
          );
        })}

        {!loading && !error && providers.length === 0 ? (
          <div className="col-span-full py-12 text-center">
            <p className="font-display text-2xl font-medium text-ink">Clinician profiles are not available yet.</p>
          </div>
        ) : null}

        {loading
          ? Array.from({ length: 6 }).map((_, index) => (
              <div key={index} aria-hidden="true">
                <div className="aspect-[4/3] animate-pulse rounded-[1.5rem] bg-primary-50" />
                <div className="relative mx-3 -mt-14 space-y-3 rounded-[1.2rem] bg-surface p-4 sm:mx-4 sm:p-5">
                  <div className="h-3 w-1/3 animate-pulse rounded bg-border" />
                  <div className="h-6 w-2/3 animate-pulse rounded bg-border" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-border" />
                </div>
              </div>
            ))
          : null}
      </div>
    </div>
  );
}
