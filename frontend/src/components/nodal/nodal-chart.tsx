"use client";

import { PlotlyChart } from "@/components/charts/plotly-chart";
import type { NodalAnalyzeResult } from "@/types/nodal";
import type { NodalChartView } from "@/stores/nodal-store";

interface NodalChartProps {
  result: NodalAnalyzeResult | null;
  chartView: NodalChartView;
}

const COLORS = [
  "#3b82f6", "#ef4444", "#22c55e", "#f59e0b", "#8b5cf6",
  "#06b6d4", "#ec4899", "#14b8a6",
];

export function NodalChart({ result, chartView }: NodalChartProps) {
  if (!result) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Run a nodal analysis to see the chart.
      </div>
    );
  }

  const traces: Plotly.Data[] = [];
  const op = result.operating_point;

  if (chartView === "nodal" || chartView === "ipr_only") {
    // IPR curve
    traces.push({
      x: result.ipr_curve.map((p) => p.q),
      y: result.ipr_curve.map((p) => p.pwf),
      type: "scatter",
      mode: "lines",
      name: `IPR (${result.ipr_model})`,
      line: { color: "#3b82f6", width: 2 },
    });

    if (chartView === "nodal") {
      // VLP curve
      traces.push({
        x: result.vlp_curve.map((p) => p.q),
        y: result.vlp_curve.map((p) => p.pwf),
        type: "scatter",
        mode: "lines",
        name: "VLP (Simplified)",
        line: { color: "#ef4444", width: 2 },
      });

      // Operating point
      if (op.found) {
        traces.push({
          x: [op.q],
          y: [op.pwf],
          type: "scatter",
          mode: "markers",
          name: `Operating Point (${Math.round(op.q)} STB/d)`,
          marker: { color: "#22c55e", size: 12, symbol: "diamond" },
        });
      }
    }
  }

  if (chartView === "sensitivity" && result.sensitivities) {
    for (const fam of result.sensitivities) {
      fam.cases.forEach((c, ci) => {
        const color = COLORS[ci % COLORS.length];

        // IPR curve for this case
        traces.push({
          x: c.ipr_curve.map((p) => p.q),
          y: c.ipr_curve.map((p) => p.pwf),
          type: "scatter",
          mode: "lines",
          name: c.label,
          line: { color, width: 1.5 },
          legendgroup: c.label,
        });

        // VLP curve (same for all if VLP param didn't change)
        traces.push({
          x: c.vlp_curve.map((p) => p.q),
          y: c.vlp_curve.map((p) => p.pwf),
          type: "scatter",
          mode: "lines",
          name: `VLP - ${c.label}`,
          line: { color, width: 1, dash: "dash" },
          legendgroup: c.label,
          showlegend: false,
        });

        // Operating point
        if (c.operating_point.found) {
          traces.push({
            x: [c.operating_point.q],
            y: [c.operating_point.pwf],
            type: "scatter",
            mode: "markers",
            name: `OP - ${c.label}`,
            marker: { color, size: 8, symbol: "diamond" },
            legendgroup: c.label,
            showlegend: false,
          });
        }
      });
    }
  }

  const layout: Partial<Plotly.Layout> = {
    xaxis: {
      title: { text: "Flow Rate (STB/d)" },
      rangemode: "tozero",
    },
    yaxis: {
      title: { text: "Flowing Bottom-Hole Pressure (psia)" },
      rangemode: "tozero",
    },
    showlegend: true,
    legend: { x: 1, xanchor: "right", y: 1 },
  };

  return <PlotlyChart data={traces} layout={layout} className="h-full w-full" />;
}
