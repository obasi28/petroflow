"use client";

import { useMemo } from "react";
import { PlotlyChart } from "@/components/charts/plotly-chart";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { getWellColor } from "./well-color-utils";
import { FLUID_RATE_UNITS } from "@/types/dca";
import type { AnalysisType } from "@/types/workspace";

export function WorkspaceChart() {
  const {
    canvasWellIds,
    canvasWellNames,
    analysisType,
    fluidType,
    chartScale,
    results,
    isAnalyzing,
  } = useWorkspaceStore();

  const { traces, layout } = useMemo(() => {
    const t: Plotly.Data[] = [];
    const l: Partial<Plotly.Layout> = {
      showlegend: true,
      legend: { x: 1, xanchor: "right" as const, y: 1, font: { size: 10 } },
    };

    if (canvasWellIds.length === 0) return { traces: t, layout: l };

    if (analysisType === "dca") {
      return buildDCATraces(canvasWellIds, canvasWellNames, results, chartScale, fluidType);
    }
    if (analysisType === "pvt") {
      return buildPVTTraces(canvasWellIds, canvasWellNames, results);
    }
    return buildProductionTraces(canvasWellIds, canvasWellNames, results, fluidType);
  }, [canvasWellIds, canvasWellNames, results, analysisType, fluidType, chartScale]);

  if (canvasWellIds.length === 0) {
    return null;
  }

  if (isAnalyzing && Object.keys(results).length === 0) {
    return <Skeleton className="h-[500px] w-full rounded-lg" />;
  }

  return (
    <div className="rounded-lg border bg-card">
      <PlotlyChart
        data={traces}
        layout={layout}
        className="h-[500px] w-full"
      />
    </div>
  );
}

// ── DCA Traces ─────────────────────────────────────────────────

function buildDCATraces(
  wellIds: string[],
  wellNames: Record<string, string>,
  results: Record<string, { status: string; dca?: Array<{ model_type: string; parameters: Record<string, number>; r_squared: number; forecast_points?: Array<{ time_months: number; rate: number }> }> }>,
  chartScale: string,
  fluidType: string,
) {
  const traces: Plotly.Data[] = [];
  const rateUnit = FLUID_RATE_UNITS[fluidType as keyof typeof FLUID_RATE_UNITS] || "bbl/d";
  const yType = chartScale === "log-log" || chartScale === "semi-log" ? "log" : "linear";
  const xType = chartScale === "log-log" ? "log" : "linear";

  for (let i = 0; i < wellIds.length; i++) {
    const wellId = wellIds[i];
    const name = wellNames[wellId] || "Well";
    const color = getWellColor(i);
    const result = results[wellId];

    if (!result || result.status !== "success" || !result.dca?.length) continue;

    // Best model (first in array, sorted by AIC)
    const best = result.dca[0];
    const points = best.forecast_points || [];

    if (points.length === 0) continue;

    // Forecast line
    traces.push({
      x: points.map((p) => p.time_months),
      y: points.map((p) => p.rate),
      type: "scatter",
      mode: "lines",
      name: `${name} (${best.model_type})`,
      line: { color, width: 2 },
      hovertemplate: `${name}<br>%{x:.0f} mo | %{y:.1f} ${rateUnit}<extra></extra>`,
    });
  }

  return {
    traces,
    layout: {
      showlegend: true,
      legend: { x: 1, xanchor: "right" as const, y: 1, font: { size: 10 } },
      xaxis: {
        title: { text: "Time (months)", font: { size: 11 } },
        type: xType as Plotly.AxisType,
      },
      yaxis: {
        title: { text: `Rate (${rateUnit})`, font: { size: 11 } },
        type: yType as Plotly.AxisType,
      },
    },
  };
}

// ── PVT Traces ─────────────────────────────────────────────────

function buildPVTTraces(
  wellIds: string[],
  wellNames: Record<string, string>,
  results: Record<string, { status: string; pvt?: { bubble_point: number; table: Array<{ pressure: number; bo: number; rs: number; mu_o: number }> } }>,
) {
  const traces: Plotly.Data[] = [];

  for (let i = 0; i < wellIds.length; i++) {
    const wellId = wellIds[i];
    const name = wellNames[wellId] || "Well";
    const color = getWellColor(i);
    const result = results[wellId];

    if (!result || result.status !== "success" || !result.pvt?.table?.length) continue;

    const table = result.pvt.table;

    // Bo curve
    traces.push({
      x: table.map((p) => p.pressure),
      y: table.map((p) => p.bo),
      type: "scatter",
      mode: "lines",
      name: `${name} Bo`,
      line: { color, width: 2 },
      yaxis: "y",
      hovertemplate: `${name}<br>P=%{x:.0f} psia | Bo=%{y:.4f} rb/stb<extra></extra>`,
    });

    // Rs curve on secondary axis
    traces.push({
      x: table.map((p) => p.pressure),
      y: table.map((p) => p.rs),
      type: "scatter",
      mode: "lines",
      name: `${name} Rs`,
      line: { color, width: 1.5, dash: "dash" },
      yaxis: "y2",
      hovertemplate: `${name}<br>P=%{x:.0f} psia | Rs=%{y:.0f} scf/stb<extra></extra>`,
    });
  }

  return {
    traces,
    layout: {
      showlegend: true,
      legend: { x: 1, xanchor: "right" as const, y: 1, font: { size: 10 } },
      xaxis: {
        title: { text: "Pressure (psia)", font: { size: 11 } },
      },
      yaxis: {
        title: { text: "Bo (rb/stb)", font: { size: 11 } },
        side: "left" as const,
      },
      yaxis2: {
        title: { text: "Rs (scf/stb)", font: { size: 11 } },
        overlaying: "y" as const,
        side: "right" as const,
      },
    },
  };
}

// ── Production Traces ──────────────────────────────────────────

function buildProductionTraces(
  wellIds: string[],
  wellNames: Record<string, string>,
  results: Record<string, { status: string; production?: Array<{ production_date: string; oil_rate: number | null; gas_rate: number | null; water_rate: number | null }> }>,
  fluidType: string,
) {
  const traces: Plotly.Data[] = [];
  const rateUnit = FLUID_RATE_UNITS[fluidType as keyof typeof FLUID_RATE_UNITS] || "bbl/d";
  const rateField = fluidType === "gas" ? "gas_rate" : fluidType === "water" ? "water_rate" : "oil_rate";

  for (let i = 0; i < wellIds.length; i++) {
    const wellId = wellIds[i];
    const name = wellNames[wellId] || "Well";
    const color = getWellColor(i);
    const result = results[wellId];

    if (!result || result.status !== "success" || !result.production?.length) continue;

    const prod = result.production;
    const x = prod.map((p) => p.production_date);
    const y = prod.map((p) => (p[rateField as keyof typeof p] as number) ?? 0);

    traces.push({
      x,
      y,
      type: "scatter",
      mode: "lines",
      name,
      line: { color, width: 1.5 },
      hovertemplate: `${name}<br>%{x} | %{y:.1f} ${rateUnit}<extra></extra>`,
    });
  }

  return {
    traces,
    layout: {
      showlegend: true,
      legend: { x: 1, xanchor: "right" as const, y: 1, font: { size: 10 } },
      xaxis: {
        title: { text: "Date", font: { size: 11 } },
        type: "date" as Plotly.AxisType,
      },
      yaxis: {
        title: { text: `Rate (${rateUnit})`, font: { size: 11 } },
      },
    },
  };
}
