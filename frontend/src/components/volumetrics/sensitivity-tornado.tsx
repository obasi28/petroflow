"use client";

import { PlotlyChart } from "@/components/charts/plotly-chart";
import type { SensitivityItem } from "@/types/volumetrics";

interface Props {
  sensitivity: SensitivityItem[];
  unit: string;
}

export function SensitivityTornado({ sensitivity, unit }: Props) {
  if (!sensitivity || sensitivity.length === 0) {
    return (
      <div className="flex h-[400px] items-center justify-center text-sm text-muted-foreground">
        No sensitivity data available
      </div>
    );
  }

  // Already sorted by impact (highest first) from backend
  // Reverse for Plotly horizontal bar (bottom = most impactful)
  const items = [...sensitivity].reverse();
  const baseHip = items[0]?.hip_at_base ?? 0;

  const labels = items.map((i) => i.label);
  const lowDelta = items.map((i) => i.hip_at_low - baseHip);
  const highDelta = items.map((i) => i.hip_at_high - baseHip);

  return (
    <PlotlyChart
      className="h-[400px]"
      data={[
        {
          y: labels,
          x: lowDelta,
          type: "bar",
          orientation: "h",
          name: "Low (−)",
          marker: { color: "#ef4444", opacity: 0.8 },
          hovertemplate: "%{y}: %{x:,.0f} " + unit + "<extra>Low</extra>",
        },
        {
          y: labels,
          x: highDelta,
          type: "bar",
          orientation: "h",
          name: "High (+)",
          marker: { color: "#22c55e", opacity: 0.8 },
          hovertemplate: "%{y}: %{x:,.0f} " + unit + "<extra>High</extra>",
        },
      ]}
      layout={{
        title: {
          text: "Parameter Sensitivity (Tornado)",
          font: { size: 13 },
        },
        xaxis: {
          title: {
            text: `Change in HIP (${unit})`,
          },
          zeroline: true,
          zerolinecolor: "rgba(255,255,255,0.3)",
          zerolinewidth: 1.5,
        },
        yaxis: {
          automargin: true,
        },
        barmode: "overlay",
        showlegend: true,
        legend: { x: 0.75, y: 1, font: { size: 9 } },
        margin: { l: 140 },
      }}
    />
  );
}
