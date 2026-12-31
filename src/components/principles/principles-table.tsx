"use client";

import { useSearchParams } from "next/navigation";
import { useId } from "react";

import { Basis } from "@/components/evidence/basis";
import { EmptyState } from "@/components/shell/page";
import { LinkedRow, RowLink } from "@/components/shell/row-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { isBet } from "@/lib/data/principles";
import type { PrincipleBasis } from "@/lib/data/types";
import { formatDate } from "@/lib/dates";

import { Cell } from "./cell";
import { PlaceLine, type PlaceNames } from "./place";

export type PrincipleRow = { principle: PrincipleBasis; place: PlaceNames; lastChange?: string };

const filters = [
  { value: "all", label: "All", keeps: () => true },
  { value: "bets", label: "Bets", keeps: isBet },
  { value: "supported", label: "Supported", keeps: (principle: PrincipleBasis) => !isBet(principle) },
  { value: "contradicted", label: "Contradicted", keeps: (principle: PrincipleBasis) => principle.contradictions > 0 },
];

/** Every principle, narrowed by ICP and by what it rests on. The address keeps the choice, so going back returns to it. */
export function PrinciplesTable({ rows, icps }: { rows: PrincipleRow[]; icps: { id: string; name: string }[] }) {
  const params = useSearchParams();
  const icpId = useId();
  const icp = icps.find(({ id }) => id === params.get("icp"))?.id ?? null;
  const filter = filters.find(({ value }) => value === params.get("show")) ?? filters[0];

  function choose(name: "icp" | "show", value: string | null) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    window.history.replaceState(null, "", next.size > 0 ? `?${next}` : window.location.pathname);
  }

  const inIcp = rows.filter(({ principle }) => !icp || principle.icp_id === icp);
  const shown = inIcp.filter(({ principle }) => filter.keeps(principle));

  return (
    <div className="flex flex-1 flex-col gap-step-4">
      <div className="flex flex-wrap items-center gap-step-3">
        <Label htmlFor={icpId} className="sr-only">
          ICP
        </Label>
        <Select
          items={[{ value: null, label: "Every ICP" }, ...icps.map(({ id, name }) => ({ value: id, label: name }))]}
          value={icp}
          onValueChange={(value: string | null) => choose("icp", value)}
        >
          <SelectTrigger id={icpId} className="max-md:w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={null}>Every ICP</SelectItem>
              {icps.map(({ id, name }) => (
                <SelectItem key={id} value={id}>
                  {name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <ToggleGroup
          aria-label="What it rests on"
          spacing={1}
          className="max-md:flex-wrap"
          value={[filter.value]}
          onValueChange={([value]) => value && choose("show", value === "all" ? null : value)}
        >
          {filters.map(({ value, label, keeps }) => (
            <ToggleGroupItem key={value} value={value} className="max-md:h-11">
              {label}
              <span className="text-muted-foreground tabular-nums">
                {inIcp.filter(({ principle }) => keeps(principle)).length}
              </span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {shown.length === 0 ? (
        <EmptyState
          title="No principles match"
          action={
            <Button variant="outline" onClick={() => window.history.replaceState(null, "", window.location.pathname)}>
              Show all principles
            </Button>
          }
        >
          Nothing here fits both filters.
        </EmptyState>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Principle</TableHead>
              <TableHead className="max-md:hidden">Where it sits</TableHead>
              <TableHead className="max-md:hidden">Rests on</TableHead>
              <TableHead className="max-md:hidden">
                <span className="block text-end">Customers</span>
              </TableHead>
              <TableHead className="max-md:hidden">
                <span className="block text-end">Contradicted</span>
              </TableHead>
              <TableHead className="max-lg:hidden">
                <span className="ps-step-4">Last reworded</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map(({ principle, place, lastChange }) => (
              <LinkedRow key={principle.id}>
                <Cell className="md:w-2/5">
                  <RowLink href={`/principles/${principle.id}`}>{principle.statement}</RowLink>
                  <div className="mt-step-2 flex flex-col gap-step-2 md:hidden">
                    <PlaceLine place={place} />
                    <Basis principle={principle} />
                  </div>
                </Cell>
                <Cell className="max-md:hidden">
                  {place.icp}
                  {place.within.length > 0 && <div className="text-muted-foreground">{place.within.join(" · ")}</div>}
                </Cell>
                <Cell className="max-md:hidden">
                  <RestsOn principle={principle} />
                </Cell>
                <Count value={principle.accounts} />
                <Count value={principle.contradictions} />
                <Cell className="ps-step-5 whitespace-nowrap max-lg:hidden">
                  {lastChange ? formatDate(lastChange) : <span className="text-muted-foreground">Never</span>}
                </Cell>
              </LinkedRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

function RestsOn({ principle }: { principle: PrincipleBasis }) {
  if (isBet(principle)) return <Badge variant="outline">Bet</Badge>;
  const kinds = [
    principle.quotes > 0 && "Customer words",
    principle.usage_facts > 0 && "Usage",
    principle.observations > 0 && "Our observation",
  ];
  return kinds.filter(Boolean).join(", ");
}

function Count({ value }: { value: number }) {
  return (
    <Cell className="max-md:hidden" end>
      {value === 0 ? <span className="text-muted-foreground">0</span> : value}
    </Cell>
  );
}
