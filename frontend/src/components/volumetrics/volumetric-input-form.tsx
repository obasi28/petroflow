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
import type { DeterministicRequest } from "@/types/volumetrics";

interface Props {
  inputs: DeterministicRequest;
  onChange: (inputs: DeterministicRequest) => void;
}

export function VolumetricInputForm({ inputs, onChange }: Props) {
  const update = (field: keyof DeterministicRequest, value: unknown) => {
    onChange({ ...inputs, [field]: value });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">Reservoir Parameters</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Fluid Type */}
        <div className="space-y-1">
          <Label className="text-xs">Fluid Type</Label>
          <Select
            value={inputs.fluid_type}
            onValueChange={(v) => update("fluid_type", v)}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="oil">Oil</SelectItem>
              <SelectItem value="gas">Gas</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Area */}
        <div className="space-y-1">
          <Label className="text-xs">Area (acres)</Label>
          <Input
            type="number"
            className="h-8 text-xs"
            value={inputs.area_acres}
            onChange={(e) => update("area_acres", parseFloat(e.target.value) || 0)}
          />
        </div>

        {/* Net Pay */}
        <div className="space-y-1">
          <Label className="text-xs">Net Pay (ft)</Label>
          <Input
            type="number"
            className="h-8 text-xs"
            value={inputs.net_pay_ft}
            onChange={(e) => update("net_pay_ft", parseFloat(e.target.value) || 0)}
          />
        </div>

        {/* Porosity */}
        <div className="space-y-1">
          <Label className="text-xs">Porosity (fraction)</Label>
          <Input
            type="number"
            step="0.01"
            className="h-8 text-xs"
            value={inputs.porosity}
            onChange={(e) => update("porosity", parseFloat(e.target.value) || 0)}
          />
        </div>

        {/* Water Saturation */}
        <div className="space-y-1">
          <Label className="text-xs">Water Saturation (Sw)</Label>
          <Input
            type="number"
            step="0.01"
            className="h-8 text-xs"
            value={inputs.water_saturation}
            onChange={(e) => update("water_saturation", parseFloat(e.target.value) || 0)}
          />
        </div>

        {/* FVF */}
        <div className="space-y-1">
          <Label className="text-xs">
            {inputs.fluid_type === "oil" ? "Bo (RB/STB)" : "Bg (ft³/scf)"}
          </Label>
          <Input
            type="number"
            step="0.01"
            className="h-8 text-xs"
            value={inputs.fvf}
            onChange={(e) => update("fvf", parseFloat(e.target.value) || 0)}
          />
        </div>

        {/* Gas Z-factor option */}
        {inputs.fluid_type === "gas" && (
          <>
            <div className="space-y-1">
              <Label className="text-xs">Initial Pressure (psia)</Label>
              <Input
                type="number"
                className="h-8 text-xs"
                placeholder="Optional (Z-factor form)"
                value={inputs.initial_pressure ?? ""}
                onChange={(e) =>
                  update("initial_pressure", e.target.value ? parseFloat(e.target.value) : null)
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Temperature (°R)</Label>
              <Input
                type="number"
                className="h-8 text-xs"
                placeholder="Optional"
                value={inputs.temperature ?? ""}
                onChange={(e) =>
                  update("temperature", e.target.value ? parseFloat(e.target.value) : null)
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Z-factor</Label>
              <Input
                type="number"
                step="0.01"
                className="h-8 text-xs"
                placeholder="Optional"
                value={inputs.z_factor ?? ""}
                onChange={(e) =>
                  update("z_factor", e.target.value ? parseFloat(e.target.value) : null)
                }
              />
            </div>
          </>
        )}

        {/* Sensitivity variation */}
        <div className="space-y-1">
          <Label className="text-xs">Sensitivity ± %</Label>
          <Input
            type="number"
            step="5"
            className="h-8 text-xs"
            value={Math.round(inputs.variation_pct * 100)}
            onChange={(e) =>
              update("variation_pct", (parseFloat(e.target.value) || 20) / 100)
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}
