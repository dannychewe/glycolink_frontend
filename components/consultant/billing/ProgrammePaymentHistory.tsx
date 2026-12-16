"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@apollo/client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Panel, PanelBody, PanelEmpty, PanelHeader, PanelList, PanelTitle } from "@/components/ui/panel";
import { getGraphQLErrorMessage } from "@/features/auth/auth-context";
import { PROGRAMME_PAYMENT_INTENTS_PAGE_QUERY, type ProgrammePaymentIntent } from "@/lib/programmes/graphql";

const PAGE_SIZE = 25;
const PAYMENT_STATUSES = ["INITIATED", "PENDING", "CONFIRMED", "FAILED", "EXPIRED", "CANCELLED"] as const;
type PaymentStatusFilter = "" | (typeof PAYMENT_STATUSES)[number];
type Payment = ProgrammePaymentIntent & { programmeInvoiceNumber: string | null; programmePayerName: string | null; programmePatientName: string | null };
type PageData = { programmePaymentIntentsPage: { items: Payment[]; total: number; page: number; limit: number } };
type Variables = { status?: string; search?: string; page: number; limit: number };
const FILTERS: readonly PaymentStatusFilter[] = ["", ...PAYMENT_STATUSES];

function title(value: string) { return value ? value.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Unknown"; }
function money(amount: string, currency: string) { const value = Number(amount); if (!Number.isFinite(value)) return "—"; try { return new Intl.NumberFormat("en-ZM", { style: "currency", currency }).format(value); } catch { return `${currency} ${value.toFixed(2)}`; } }
function tone(status: string) { const normalized = status.toUpperCase(); return normalized === "CONFIRMED" ? "success" as const : ["FAILED", "CANCELLED", "EXPIRED"].includes(normalized) ? "danger" as const : "warning" as const; }

export function ProgrammePaymentHistory() {
  const [status, setStatus] = useState<PaymentStatusFilter>("");
  const [search, setSearch] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => { const timeout = window.setTimeout(() => setSearchTerm(search.trim()), 300); return () => window.clearTimeout(timeout); }, [search]);
  const variables: Variables = { status: status || undefined, search: searchTerm || undefined, page, limit: PAGE_SIZE };
  const { data, loading, error, refetch } = useQuery<PageData, Variables>(PROGRAMME_PAYMENT_INTENTS_PAGE_QUERY, { variables, fetchPolicy: "cache-and-network", notifyOnNetworkStatusChange: true });
  const result = data?.programmePaymentIntentsPage;
  const items = result?.items ?? [];
  const pages = Math.max(1, Math.ceil((result?.total ?? 0) / PAGE_SIZE));
  return <Panel>
    <PanelHeader><PanelTitle count={result?.total ?? 0}>Programme payment history</PanelTitle><Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch(variables)}>Refresh</Button></PanelHeader>
    <PanelBody className="space-y-4">
      <Input aria-label="Search programme payments" placeholder="Search invoice, payer, or patient" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter payment status">{FILTERS.map((filter) => <Button key={filter || "ALL"} type="button" size="sm" variant={status === filter ? "primary" : "ghost"} aria-pressed={status === filter} onClick={() => { setStatus(filter); setPage(1); }}>{title(filter || "All")}</Button>)}</div>
      {error && !result ? <PanelEmpty className="text-danger">{getGraphQLErrorMessage(error, "Unable to load programme payments.")} <Button type="button" size="sm" variant="secondary" onClick={() => void refetch(variables)}>Retry</Button></PanelEmpty> : null}
      {error && result ? <p role="status" className="text-sm text-warning">Showing saved payments. The latest refresh failed.</p> : null}
      {loading && !result ? <div className="h-32 animate-pulse rounded-lg bg-border/40" /> : null}
      {!loading && !error && items.length === 0 ? <PanelEmpty>{searchTerm ? "No payments match this search." : "No programme payment intents found."}</PanelEmpty> : null}
      {items.length ? <PanelList>{items.map((payment) => <Link key={payment.id} href={`/consultant/billing/payments/${payment.id}`} className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-background"><span><span className="block text-sm font-semibold text-text">{payment.programmeInvoiceNumber || `Payment ${payment.id.slice(0, 8)}`}</span><span className="mt-1 block text-xs text-muted">{[payment.programmePayerName, payment.programmePatientName, title(payment.method), money(payment.amount, payment.currency)].filter(Boolean).join(" · ")}</span></span><Badge variant={tone(payment.status)}>{title(payment.status)}</Badge></Link>)}</PanelList> : null}
      {result && pages > 1 ? <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3"><p className="text-xs text-muted">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, result.total)} of {result.total}</p><div className="flex items-center gap-2"><Button type="button" size="sm" variant="ghost" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}><ChevronLeft className="size-4" />Previous</Button><span className="text-xs text-muted">Page {page} of {pages}</span><Button type="button" size="sm" variant="ghost" disabled={page >= pages || loading} onClick={() => setPage((current) => current + 1)}>Next<ChevronRight className="size-4" /></Button></div></footer> : null}
    </PanelBody>
  </Panel>;
}
