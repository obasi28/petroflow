"use client";

import { PlotlyChart } from "@/components/charts/plotly-chart";
import type { AquiferPlotData } from "@/types/material-balance";

interface Props {
  data: AquiferPlotData;
}

export function AquiferChart({ data }: Props) {
  const modelLabel =
    data.model === "fetkovich"
      ? "Fetkovich"
      : data.model === "carter_tracy"
        ? "Carter-Tracy"
        : data.model === "van_everdingen_hurst"
          ? "Van Everdingen-Hurst"
          : data.model === "pot"
            ? "Pot (Tank)"
            : data.model;

  return (
    <div className="space-y-4">
      {/* Cumulative water influx */}
      <PlotlyChart
        className="h-[280px]"
        data={[
          {
            x: data.times.map((t) => t / 365),
            y: data.We.map((w) => w / 1e6),
            type: "scatter",
            mode: "lines+markers",
            line: { color: "hsl(210, 100%, 52%)", width: 2 },
            marker: { size: 5 },
            name: `We (${modelLabel})`,
          },
        ]}
        layout={{
          title: { text: "Cumulative Water Influx", font: { size: 13 } },
          xaxis: { title: { text: "Time (years)" } },
          yaxis: { title: { text: "We (MMbbl)" } },
          showlegend: true,
          legend: { x: 0.02, y: 0.98, font: { size: 9 } },
        }}
      />

      {/* Water influx rate + aquifer pressure */}
      <PlotlyChart
        className="h-[280px]"
        data={[
          {
            x: data.times.map((t) => t / 365),
            y: data.qw_rate,
            type: "scatter",
            mode: "lines+markers",
            line: { color: "#22c55e", width: 2 },
            marker: { size: 4 },
            name: "Influx Rate (bbl/d)",
            yaxis: "y",
          },
          {
            x: data.times.map((t) => t / 365),
            y: data.p_aquifer,
            type: "scatter",
            mode: "lines+markers",
            line: { color: "#ef4444", width: 2, dash: "dash" },
            marker: { size: 4 },
            name: "Aquifer Pressure (psia)",
            yaxis: "y2",
          },
        ]}
        layout={{
          title: { text: "Water Influx Rate & Aquifer Pressure", font: { size: 13 } },
          xaxis: { title: { text: "Time (years)" } },
          yaxis: {
            title: { text: "Influx Rate (bbl/d)", font: { color: "#22c55e" } },
            side: "left",
          },
          yaxis2: {
            title: { text: "Aquifer Pressure (psia)", font: { color: "#ef4444" } },
            side: "right",
            overlaying: "y",
          },
          showlegend: true,
          legend: { x: 0.02, y: 0.98, font: { size: 9 } },
        }}
      />
    </div>
  );
}
