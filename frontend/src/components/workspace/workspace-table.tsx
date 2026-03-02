"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { getWellColor } from "./well-color-utils";
import { MODEL_LABELS } from "@/types/dca";
import { formatNumber } from "@/lib/utils";
import type { Well } from "@/types/well";

interface WorkspaceTableProps {
  wells: Well[];
}

export function WorkspaceTable({ wells }: WorkspaceTableProps) {
  const { canvasWellIds, canvasWellNames, results, analysisType } =
    useWorkspaceStore();

  if (canvasWellIds.length === 0) return null;

  const hasResults = Object.keys(results).length > 0;
  if (!hasResults) return null;

  if (analysisType === "dca") {
    return <DCATable wellIds={canvasWellIds} wellNames={canvasWellNames} results={results} />;
  }
  if (analysisType === "pvt") {
    return <PVTTable wellIds={canvasWellIds} wellNames={canvasWellNames} results={results} />;
  }
  return <ProductionTable wellIds={canvasWellIds} wellNames={canvasWellNames} results={results} wells={wells} />;
}

// ── DCA Table ──────────────────────────────────────────────────

function DCATable({
  wellIds,
  wellNames,
  results,
}: {
  wellIds: string[];
  wellNames: Record<string, string>;
  results: Record<string, { status: string; dca?: Array<{ model_type: string; parameters: Record<string, number>; r_squared: number; rmse: number; eur: number | null }> }>;
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[200px]">Well</TableHead>
            <TableHead>Model</TableHead>
            <TableHead className="text-right">qi</TableHead>
            <TableHead className="text-right">di</TableHead>
            <TableHead className="text-right">b</TableHead>
            <TableHead className="text-right">R²</TableHead>
            <TableHead className="text-right">EUR</TableHead>
            <TableHead className="text-center">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {wellIds.map((wellId, index) => {
            const name = wellNames[wellId] || "Well";
            const color = getWellColor(index);
            const result = results[wellId];
            const best = result?.dca?.[0];

            return (
              <TableRow key={wellId}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-xs font-medium truncate max-w-[160px]">
                      {name}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-xs">
                  {best ? MODEL_LABELS[best.model_type as keyof typeof MODEL_LABELS] || best.model_type : "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {best?.parameters?.qi ? formatNumber(best.parameters.qi, 1) : "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {best?.parameters?.di ? best.parameters.di.toFixed(4) : "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {best?.parameters?.b != null ? best.parameters.b.toFixed(2) : "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {best?.r_squared != null ? best.r_squared.toFixed(4) : "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs font-semibold">
                  {best?.eur ? formatNumber(best.eur, 0) : "—"}
                </TableCell>
                <TableCell className="text-center">
                  <StatusDot status={result?.status} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

// ── PVT Table ──────────────────────────────────────────────────

function PVTTable({
  wellIds,
  wellNames,
  results,
}: {
  wellIds: string[];
  wellNames: Record<string, string>;
  results: Record<string, { status: string; pvt?: { bubble_point: number; rs_at_pb: number; bo_at_pb: number; mu_o_at_pb: number; inputs: Record<string, number> } }>;
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[200px]">Well</TableHead>
            <TableHead className="text-right">API Gravity</TableHead>
            <TableHead className="text-right">Pb (psia)</TableHead>
            <TableHead className="text-right">Bo at Pb</TableHead>
            <TableHead className="text-right">Rs at Pb</TableHead>
            <TableHead className="text-right">μo at Pb</TableHead>
            <TableHead className="text-center">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {wellIds.map((wellId, index) => {
            const name = wellNames[wellId] || "Well";
            const color = getWellColor(index);
            const result = results[wellId];
            const pvt = result?.pvt;

            return (
              <TableRow key={wellId}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-xs font-medium truncate max-w-[160px]">
                      {name}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {pvt?.inputs?.api_gravity?.toFixed(1) ?? "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {pvt?.bubble_point ? formatNumber(pvt.bubble_point, 0) : "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {pvt?.bo_at_pb?.toFixed(4) ?? "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {pvt?.rs_at_pb ? formatNumber(pvt.rs_at_pb, 0) : "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {pvt?.mu_o_at_pb?.toFixed(3) ?? "—"}
                </TableCell>
                <TableCell className="text-center">
                  <StatusDot status={result?.status} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

// ── Production Table ───────────────────────────────────────────

function ProductionTable({
  wellIds,
  wellNames,
  results,
  wells,
}: {
  wellIds: string[];
  wellNames: Record<string, string>;
  results: Record<string, { status: string; production?: Array<{ oil_rate: number | null; gas_rate: number | null; cum_oil: number | null; cum_gas: number | null }> }>;
  wells: Well[];
}) {
  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[200px]">Well</TableHead>
            <TableHead className="text-right">Records</TableHead>
            <TableHead className="text-right">Peak Oil</TableHead>
            <TableHead className="text-right">Cum Oil</TableHead>
            <TableHead className="text-right">Cum Gas</TableHead>
            <TableHead className="text-right">Current Rate</TableHead>
            <TableHead className="text-center">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {wellIds.map((wellId, index) => {
            const name = wellNames[wellId] || "Well";
            const color = getWellColor(index);
            const result = results[wellId];
            const prod = result?.production || [];
            const peakOil = Math.max(0, ...prod.map((p) => p.oil_rate ?? 0));
            const lastRecord = prod[prod.length - 1];
            const lastCumOil = lastRecord?.cum_oil;
            const lastCumGas = prod[prod.length - 1]?.cum_gas;

            return (
              <TableRow key={wellId}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-xs font-medium truncate max-w-[160px]">
                      {name}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {prod.length || "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {peakOil > 0 ? formatNumber(peakOil, 1) : "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {lastCumOil ? formatNumber(lastCumOil, 0) : "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {lastCumGas ? formatNumber(lastCumGas, 0) : "—"}
                </TableCell>
                <TableCell className="text-right font-mono text-xs">
                  {lastRecord?.oil_rate ? formatNumber(lastRecord.oil_rate, 1) : "—"}
                </TableCell>
                <TableCell className="text-center">
                  <StatusDot status={result?.status} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

// ── Status indicator ───────────────────────────────────────────

function StatusDot({ status }: { status?: string }) {
  if (!status) {
    return <span className="inline-block size-2 animate-pulse rounded-full bg-muted-foreground/30" />;
  }
  if (status === "success") {
    return <span className="inline-block size-2 rounded-full bg-emerald-500" />;
  }
  if (status === "no_data") {
    return <span className="inline-block size-2 rounded-full bg-amber-500" title="No data available" />;
  }
  return <span className="inline-block size-2 rounded-full bg-destructive" title="Analysis failed" />;
}
