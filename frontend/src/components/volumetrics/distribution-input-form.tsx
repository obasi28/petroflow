"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ParameterDistributionInput } from "@/types/volumetrics";
import { DISTRIBUTION_TYPES, VOLUMETRIC_PARAMETERS } from "@/types/volumetrics";

interface Props {
  distributions: ParameterDistributionInput[];
  iterations: number;
  onChange: (dists: ParameterDistributionInput[]) => void;
  onIterationsChange: (n: number) => void;
}

export function DistributionInputForm({
  distributions,
  iterations,
  onChange,
  onIterationsChange,
}: Props) {
  const updateDist = (
    idx: number,
    field: keyof ParameterDistributionInput,
    value: unknown,
  ) => {
    const updated = [...distributions];
    updated[idx] = { ...updated[idx], [field]: value };
    onChange(updated);
  };

  const paramLabel = (name: string) =>
    VOLUMETRIC_PARAMETERS.find((p) => p.key === name)?.label ?? name;

  const needsTriFields = (dt: string) =>
    dt === "triangular" || dt === "uniform";
  const needsNormFields = (dt: string) =>
    dt === "normal" || dt === "lognormal";
  const needsBetaFields = (dt: string) => dt === "beta";

  return (
    <div className="space-y-3">
      {/* Iteration count */}
      <Card>
        <CardContent className="pt-4">
          <div className="space-y-1">
            <Label className="text-xs">Iterations</Label>
            <Input
              type="number"
              step="1000"
              className="h-8 text-xs"
              value={iterations}
              onChange={(e) =>
                onIterationsChange(
                  Math.max(100, Math.min(100000, parseInt(e.target.value) || 10000)),
                )
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Per-parameter distributions */}
      {distributions.map((dist, idx) => (
        <Card key={dist.name}>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs">{paramLabel(dist.name)}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Select
              value={dist.dist_type}
              onValueChange={(v) => updateDist(idx, "dist_type", v)}
            >
              <SelectTrigger className="h-7 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DISTRIBUTION_TYPES.map((dt) => (
                  <SelectItem key={dt.value} value={dt.value}>
                    {dt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {needsTriFields(dist.dist_type) && (
              <div className="grid grid-cols-3 gap-1.5">
                <div className="space-y-0.5">
                  <Label className="text-[10px]">Min</Label>
                  <Input
                    type="number"
                    step="any"
                    className="h-7 text-xs"
                    value={dist.min_val ?? ""}
                    onChange={(e) =>
                      updateDist(idx, "min_val", parseFloat(e.target.value) || 0)
                    }
                  />
                </div>
                {dist.dist_type === "triangular" && (
                  <div className="space-y-0.5">
                    <Label className="text-[10px]">Mode</Label>
                    <Input
                      type="number"
                      step="any"
                      className="h-7 text-xs"
                      value={dist.mode_val ?? ""}
                      onChange={(e) =>
                        updateDist(idx, "mode_val", parseFloat(e.target.value) || 0)
                      }
                    />
                  </div>
                )}
                <div className="space-y-0.5">
                  <Label className="text-[10px]">Max</Label>
                  <Input
                    type="number"
                    step="any"
                    className="h-7 text-xs"
                    value={dist.max_val ?? ""}
                    onChange={(e) =>
                      updateDist(idx, "max_val", parseFloat(e.target.value) || 0)
                    }
                  />
                </div>
              </div>
            )}

            {needsNormFields(dist.dist_type) && (
              <div className="grid grid-cols-2 gap-1.5">
                <div className="space-y-0.5">
                  <Label className="text-[10px]">Mean</Label>
                  <Input
                    type="number"
                    step="any"
                    className="h-7 text-xs"
                    value={dist.mean ?? ""}
                    onChange={(e) =>
                      updateDist(idx, "mean", parseFloat(e.target.value) || 0)
                    }
                  />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-[10px]">Std Dev</Label>
                  <Input
                    type="number"
                    step="any"
                    className="h-7 text-xs"
                    value={dist.std ?? ""}
                    onChange={(e) =>
                      updateDist(idx, "std", parseFloat(e.target.value) || 0)
                    }
                  />
                </div>
              </div>
            )}

            {needsBetaFields(dist.dist_type) && (
              <div className="grid grid-cols-2 gap-1.5">
                <div className="space-y-0.5">
                  <Label className="text-[10px]">Alpha</Label>
                  <Input
                    type="number"
                    step="any"
                    className="h-7 text-xs"
                    value={dist.alpha ?? ""}
                    onChange={(e) =>
                      updateDist(idx, "alpha", parseFloat(e.target.value) || 0)
                    }
                  />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-[10px]">Beta</Label>
                  <Input
                    type="number"
                    step="any"
                    className="h-7 text-xs"
                    value={dist.beta_param ?? ""}
                    onChange={(e) =>
                      updateDist(idx, "beta_param", parseFloat(e.target.value) || 0)
                    }
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
