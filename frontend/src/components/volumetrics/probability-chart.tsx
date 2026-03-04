"use client";

import { PlotlyChart } from "@/components/charts/plotly-chart";
import type { MonteCarloResult } from "@/types/volumetrics";

interface Props {
  result: MonteCarloResult;
  mode: "histogram" | "cdf" | "convergence";
}

const P_LINE_COLOR = "rgba(255, 255, 255, 0.4)";

export function ProbabilityChart({ result, mode }: Props) {
  const unit = result.unit;
  const label = result.fluid_type === "oil" ? "OOIP" : "OGIP";

  if (mode === "histogram") {
    return (
      <PlotlyChart
        className="h-[400px]"
        data={[
          {
            x: result.histogram_bins,
            y: result.histogram_counts,
            type: "bar",
            marker: { color: "hsl(210, 100%, 52%)", opacity: 0.8 },
            name: label,
          },
          // P90 line
          {
            x: [result.p90, result.p90],
            y: [0, Math.max(...result.histogram_counts)],
            type: "scatter",
            mode: "lines",
            line: { color: "#22c55e", dash: "dash", width: 1.5 },
            name: `P90 = ${(result.p90 / 1e6).toFixed(1)}M`,
          },
          // P50 line
          {
            x: [result.p50, result.p50],
            y: [0, Math.max(...result.histogram_counts)],
            type: "scatter",
            mode: "lines",
            line: { color: "#eab308", dash: "dash", width: 1.5 },
            name: `P50 = ${(result.p50 / 1e6).toFixed(1)}M`,
          },
          // P10 line
          {
            x: [result.p10, result.p10],
            y: [0, Math.max(...result.histogram_counts)],
            type: "scatter",
            mode: "lines",
            line: { color: "#ef4444", dash: "dash", width: 1.5 },
            name: `P10 = ${(result.p10 / 1e6).toFixed(1)}M`,
          },
        ]}
        layout={{
          title: { text: `${label} Distribution`, font: { size: 13 } },
          xaxis: { title: { text: `${label} (${unit})` } },
          yaxis: { title: { text: "Frequency" } },
          showlegend: true,
          legend: { x: 0.7, y: 0.95, font: { size: 9 } },
          bargap: 0.05,
        }}
      />
    );
  }

  if (mode === "cdf") {
    return (
      <PlotlyChart
        className="h-[400px]"
        data={[
          {
            x: result.cdf_values,
            y: result.cdf_probabilities.map((p) => (1 - p) * 100),
            type: "scatter",
            mode: "lines",
            line: { color: "hsl(210, 100%, 52%)", width: 2 },
            name: "Exceedance",
          },
          // P90 marker
          {
            x: [result.p90],
            y: [90],
            type: "scatter",
            mode: "text+markers",
            marker: { color: "#22c55e", size: 8 },
            text: ["P90"],
            textposition: "top right",
            textfont: { size: 10, color: "#22c55e" },
            name: "P90",
          },
          // P50 marker
          {
            x: [result.p50],
            y: [50],
            type: "scatter",
            mode: "text+markers",
            marker: { color: "#eab308", size: 8 },
            text: ["P50"],
            textposition: "top right",
            textfont: { size: 10, color: "#eab308" },
            name: "P50",
          },
          // P10 marker
          {
            x: [result.p10],
            y: [10],
            type: "scatter",
            mode: "text+markers",
            marker: { color: "#ef4444", size: 8 },
            text: ["P10"],
            textposition: "top right",
            textfont: { size: 10, color: "#ef4444" },
            name: "P10",
          },
          // Horizontal reference lines
          ...([90, 50, 10] as const).map((pct) => ({
            x: [Math.min(...result.cdf_values), Math.max(...result.cdf_values)],
            y: [pct, pct],
            type: "scatter" as const,
            mode: "lines" as const,
            line: { color: P_LINE_COLOR, dash: "dot" as const, width: 0.5 },
            showlegend: false,
          })),
        ]}
        layout={{
          title: {
            text: `${label} Exceedance Probability`,
            font: { size: 13 },
          },
          xaxis: { title: { text: `${label} (${unit})` } },
          yaxis: {
            title: { text: "Probability of Exceedance (%)" },
            range: [0, 100],
          },
          showlegend: true,
          legend: { x: 0.7, y: 0.95, font: { size: 9 } },
        }}
      />
    );
  }

  // Convergence
  return (
    <PlotlyChart
      className="h-[400px]"
      data={[
        {
          x: result.convergence_iterations,
          y: result.convergence_p50,
          type: "scatter",
          mode: "lines+markers",
          line: { color: "hsl(210, 100%, 52%)", width: 2 },
          marker: { size: 4 },
          name: "P50",
        },
      ]}
      layout={{
        title: {
          text: "P50 Convergence",
          font: { size: 13 },
        },
        xaxis: { title: { text: "Iterations" } },
        yaxis: { title: { text: `P50 ${label} (${unit})` } },
        showlegend: false,
      }}
    />
  );
}
