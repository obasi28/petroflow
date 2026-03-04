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
import { Button } from "@/components/ui/button";
import type { AquiferConfigInput, AquiferModelType } from "@/types/material-balance";
import { AQUIFER_MODELS } from "@/types/material-balance";
import { Waves } from "lucide-react";

interface Props {
  config: AquiferConfigInput;
  onChange: (config: AquiferConfigInput) => void;
}

const FIELDS: {
  key: keyof AquiferConfigInput;
  label: string;
  unit: string;
  step?: string;
}[] = [
  { key: "k", label: "Permeability", unit: "md" },
  { key: "phi", label: "Porosity", unit: "frac", step: "0.01" },
  { key: "mu_w", label: "Water Viscosity", unit: "cp", step: "0.1" },
  { key: "ct", label: "Compressibility", unit: "1/psi", step: "0.000001" },
  { key: "re", label: "Reservoir Radius", unit: "ft" },
  { key: "ra", label: "Aquifer Radius", unit: "ft" },
  { key: "h", label: "Net Thickness", unit: "ft" },
  { key: "theta", label: "Encroachment Angle", unit: "deg" },
];

export function AquiferConfigPanel({ config, onChange }: Props) {
  const isActive = config.model !== "none";
  const showVEHOption = config.model === "veh";

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-1.5 text-sm">
          <Waves className="h-3.5 w-3.5" />
          Aquifer Model
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <Select
          value={config.model}
          onValueChange={(v) =>
            onChange({ ...config, model: v as AquiferModelType })
          }
        >
          <SelectTrigger className="h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(AQUIFER_MODELS).map(([key, label]) => (
              <SelectItem key={key} value={key} className="text-xs">
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {isActive && (
          <div className="space-y-1.5 pt-1">
            {FIELDS.map(({ key, label, unit, step }) => (
              <div key={key} className="grid grid-cols-[1fr_auto] items-center gap-1">
                <Label className="text-[10px] text-muted-foreground">
                  {label} ({unit})
                </Label>
                <Input
                  type="number"
                  step={step || "1"}
                  value={config[key] as number}
                  onChange={(e) =>
                    onChange({ ...config, [key]: parseFloat(e.target.value) || 0 })
                  }
                  className="h-6 w-24 text-right text-[11px]"
                />
              </div>
            ))}

            {showVEHOption && (
              <div className="flex items-center justify-between pt-1">
                <Label className="text-[10px] text-muted-foreground">
                  Aquifer Extent
                </Label>
                <div className="flex gap-0.5">
                  <Button
                    variant={config.infinite ? "default" : "ghost"}
                    size="sm"
                    className="h-6 px-2 text-[10px]"
                    onClick={() => onChange({ ...config, infinite: true })}
                  >
                    Infinite
                  </Button>
                  <Button
                    variant={!config.infinite ? "default" : "ghost"}
                    size="sm"
                    className="h-6 px-2 text-[10px]"
                    onClick={() => onChange({ ...config, infinite: false })}
                  >
                    Finite
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
