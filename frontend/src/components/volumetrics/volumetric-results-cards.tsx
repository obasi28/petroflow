"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { DeterministicResult, MonteCarloResult } from "@/types/volumetrics";

function formatNumber(value: number, unit: string): string {
  if (unit === "scf") {
    if (value >= 1e12) return `${(value / 1e12).toFixed(2)} Tscf`;
    if (value >= 1e9) return `${(value / 1e9).toFixed(2)} Bscf`;
    if (value >= 1e6) return `${(value / 1e6).toFixed(2)} MMscf`;
    return `${value.toFixed(0)} scf`;
  }
  // oil (STB)
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)} MMSTB`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)} MSTB`;
  return `${value.toFixed(0)} STB`;
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono font-medium">{value}</span>
    </div>
  );
}

interface DeterministicCardsProps {
  result: DeterministicResult;
}

export function DeterministicResultCards({ result }: DeterministicCardsProps) {
  const unit = result.unit;
  const hip = result.hydrocarbon_in_place;
  const label = result.fluid_type === "oil" ? "OOIP" : "OGIP";

  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="space-y-3 pt-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">{label}</span>
            <Badge variant="secondary" className="text-xs">
              Deterministic
            </Badge>
          </div>
          <div className="text-2xl font-bold">{formatNumber(hip, unit)}</div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 pt-4">
          <StatRow label="Pore Volume" value={formatNumber(result.pore_volume_bbl, "STB")} />
          <StatRow label="HC Pore Volume" value={formatNumber(result.hc_pore_volume_bbl, "STB")} />
          <StatRow label="Fluid Type" value={result.fluid_type === "oil" ? "Oil" : "Gas"} />
          <StatRow label="Unit" value={unit} />
        </CardContent>
      </Card>
    </div>
  );
}

interface MonteCarloCardsProps {
  result: MonteCarloResult;
}

export function MonteCarloResultCards({ result }: MonteCarloCardsProps) {
  const unit = result.unit;

  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="space-y-3 pt-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">
              {result.fluid_type === "oil" ? "OOIP" : "OGIP"}
            </span>
            <Badge variant="secondary" className="text-xs">
              Monte Carlo
            </Badge>
          </div>
          <div className="text-2xl font-bold">{formatNumber(result.p50, unit)}</div>
          <p className="text-[10px] text-muted-foreground">
            P50 (Best Estimate)
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 pt-4">
          <div className="mb-2 text-xs font-medium">SPE/PRMS Percentiles</div>
          <StatRow label="P90 (Proved)" value={formatNumber(result.p90, unit)} />
          <StatRow label="P50 (Probable)" value={formatNumber(result.p50, unit)} />
          <StatRow label="P10 (Possible)" value={formatNumber(result.p10, unit)} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 pt-4">
          <div className="mb-2 text-xs font-medium">Statistics</div>
          <StatRow label="Mean" value={formatNumber(result.mean, unit)} />
          <StatRow label="Std Dev" value={formatNumber(result.std, unit)} />
          <StatRow label="Iterations" value={result.n_iterations.toLocaleString()} />
          <StatRow
            label="CV"
            value={`${((result.std / result.mean) * 100).toFixed(1)}%`}
          />
        </CardContent>
      </Card>
    </div>
  );
}
