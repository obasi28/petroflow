"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { NodalTestPointsTable } from "./nodal-test-points-table";
import type { IPRInput, IPRModelType, TestPoint } from "@/types/nodal";
import { IPR_MODELS } from "@/types/nodal";

interface NodalIPRFormProps {
  inputs: IPRInput;
  onChange: (inputs: IPRInput) => void;
}

export function NodalIPRForm({ inputs, onChange }: NodalIPRFormProps) {
  const model = inputs.model;
  const needsMultiPoint = model === "fetkovich" || model === "jones";
  const needsPb = model === "composite";
  const needsFE = model === "standing";

  const setField = <K extends keyof IPRInput>(key: K, value: IPRInput[K]) => {
    onChange({ ...inputs, [key]: value });
  };

  const handleModelChange = (m: IPRModelType) => {
    const updated: IPRInput = { ...inputs, model: m };
    if ((m === "fetkovich" || m === "jones") && (!inputs.test_points || inputs.test_points.length < 2)) {
      updated.test_points = [
        { q: 200, pwf: 2500 },
        { q: 500, pwf: 2000 },
        { q: 800, pwf: 1200 },
      ];
    }
    if (m === "composite" && !inputs.pb) {
      updated.pb = inputs.pr ? inputs.pr * 0.7 : 2100;
    }
    if (m === "standing" && !inputs.fe) {
      updated.fe = 1.0;
    }
    onChange(updated);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          IPR Model
          <Badge variant="outline" className="text-[10px] font-normal">
            {IPR_MODELS.find((m) => m.value === model)?.label ?? model}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Model selector */}
        <div className="space-y-1">
          <Label className="text-xs">Model</Label>
          <Select value={model} onValueChange={(v) => handleModelChange(v as IPRModelType)}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {IPR_MODELS.map((m) => (
                <SelectItem key={m.value} value={m.value} className="text-xs">
                  <span>{m.label}</span>
                  <span className="ml-2 text-[10px] text-muted-foreground">{m.description}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Reservoir Pressure — always shown */}
        <div className="space-y-1">
          <Label className="text-xs">Reservoir Pressure (psia)</Label>
          <Input
            type="number"
            value={inputs.pr || ""}
            onChange={(e) => setField("pr", parseFloat(e.target.value) || 0)}
            className="h-8 text-xs"
          />
        </div>

        {/* Single-point test data (Vogel, Composite, Standing) */}
        {!needsMultiPoint && (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">q_test (STB/d)</Label>
              <Input
                type="number"
                value={inputs.q_test ?? ""}
                onChange={(e) => setField("q_test", parseFloat(e.target.value) || null)}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Pwf_test (psia)</Label>
              <Input
                type="number"
                value={inputs.pwf_test ?? ""}
                onChange={(e) => setField("pwf_test", parseFloat(e.target.value) || null)}
                className="h-8 text-xs"
              />
            </div>
          </div>
        )}

        {/* Multi-point test table (Fetkovich, Jones) */}
        {needsMultiPoint && (
          <NodalTestPointsTable
            points={inputs.test_points ?? [{ q: 0, pwf: 0 }, { q: 0, pwf: 0 }]}
            onChange={(pts: TestPoint[]) => setField("test_points", pts)}
          />
        )}

        {/* Bubble point (Composite only) */}
        {needsPb && (
          <div className="space-y-1">
            <Label className="text-xs">Bubble Point Pressure (psia)</Label>
            <Input
              type="number"
              value={inputs.pb ?? ""}
              onChange={(e) => setField("pb", parseFloat(e.target.value) || null)}
              className="h-8 text-xs"
            />
          </div>
        )}

        {/* Flow Efficiency (Standing only) */}
        {needsFE && (
          <div className="space-y-1">
            <Label className="text-xs">Flow Efficiency (FE)</Label>
            <Input
              type="number"
              value={inputs.fe ?? ""}
              onChange={(e) => setField("fe", parseFloat(e.target.value) || null)}
              className="h-8 text-xs"
              step="0.1"
              min={0.1}
              max={2.0}
            />
            <p className="text-[10px] text-muted-foreground">
              FE &gt; 1 = stimulated, FE &lt; 1 = damaged
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
