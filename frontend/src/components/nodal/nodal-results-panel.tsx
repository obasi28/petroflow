"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { NodalAnalyzeResult } from "@/types/nodal";

interface NodalResultsPanelProps {
  result: NodalAnalyzeResult | null;
}

function KPI({ label, value, unit }: { label: string; value: string | number; unit?: string }) {
  return (
    <div className="rounded-md border p-2.5">
      <p className="text-[10px] text-muted-foreground leading-tight">{label}</p>
      <p className="text-lg font-bold font-mono tabular-nums">{value}</p>
      {unit && <p className="text-[10px] text-muted-foreground">{unit}</p>}
    </div>
  );
}

export function NodalResultsPanel({ result }: NodalResultsPanelProps) {
  if (!result) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Results</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">
            Run a nodal analysis to see results.
          </p>
        </CardContent>
      </Card>
    );
  }

  const op = result.operating_point;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          Results
          <Badge variant="outline" className="text-[10px] font-normal capitalize">
            {result.ipr_model}
          </Badge>
          <Badge variant="secondary" className="text-[10px] font-normal">
            Simplified VLP
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <KPI
          label="Operating Rate"
          value={op.found ? op.q.toLocaleString(undefined, { maximumFractionDigits: 0 }) : "--"}
          unit="STB/d"
        />
        <KPI
          label="Operating BHP"
          value={op.found ? op.pwf.toLocaleString(undefined, { maximumFractionDigits: 0 }) : "--"}
          unit="psia"
        />
        <KPI
          label="AOF (q_max)"
          value={result.aof.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          unit="STB/d"
        />
        <KPI
          label="Productivity Index (J)"
          value={result.j != null ? result.j.toFixed(3) : "--"}
          unit="STB/d/psi"
        />
        {!op.found && (
          <p className="text-xs text-yellow-500 mt-2">
            No intersection found — VLP pressure exceeds reservoir pressure at all rates.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
