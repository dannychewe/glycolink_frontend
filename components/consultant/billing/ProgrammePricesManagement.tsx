"use client";

import { useState } from "react";
import { useQuery } from "@apollo/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelEmpty, PanelHeader, PanelList, PanelTitle } from "@/components/ui/panel";
import { ProgrammePricingPanel } from "@/components/consultant/programmes/ProgrammePricingPanel";
import { getGraphQLErrorMessage } from "@/features/auth/auth-context";
import { CLINIC_CARE_PROGRAMMES_QUERY, type CareProgramme } from "@/lib/programmes/graphql";

type Data = { clinicCareProgrammes: CareProgramme[] };
function title(value: string) { return value.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function statusTone(status: string) { return status.toUpperCase() === "ACTIVE" ? "success" as const : status.toUpperCase() === "PAUSED" ? "warning" as const : "secondary" as const; }

export function ProgrammePricesManagement() {
  const [programmeId, setProgrammeId] = useState("");
  const { data, loading, error, refetch } = useQuery<Data>(CLINIC_CARE_PROGRAMMES_QUERY, { fetchPolicy: "cache-and-network" });
  const programmes = data?.clinicCareProgrammes ?? [];
  if (programmeId) return <div className="space-y-5"><Button type="button" size="sm" variant="secondary" onClick={() => setProgrammeId("")}>← All care programmes</Button><ProgrammePricingPanel programmeId={programmeId} /></div>;
  return <Panel><PanelHeader><PanelTitle count={programmes.length}>Care programmes</PanelTitle><Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void refetch()}>Refresh</Button></PanelHeader>{error && !data ? <PanelEmpty className="text-danger">{getGraphQLErrorMessage(error, "Unable to load care programmes.")} <Button type="button" size="sm" variant="secondary" onClick={() => void refetch()}>Retry</Button></PanelEmpty> : loading && !data ? <PanelEmpty>Loading care programmes…</PanelEmpty> : programmes.length === 0 ? <PanelEmpty>No care programmes found.</PanelEmpty> : <PanelList>{programmes.map((programme) => <button key={programme.id} type="button" onClick={() => setProgrammeId(programme.id)} className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-background"><span><span className="block text-sm font-semibold text-text">{programme.name}</span><span className="mt-1 block text-xs text-muted">{programme.code || "No programme code"}</span></span><Badge variant={statusTone(programme.status)}>{title(programme.status)}</Badge></button>)}</PanelList>}</Panel>;
}
