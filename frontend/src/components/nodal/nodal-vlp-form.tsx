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
import type { VLPInput } from "@/types/nodal";
import { TUBING_SIZES } from "@/types/nodal";

interface NodalVLPFormProps {
  inputs: VLPInput;
  onChange: (inputs: VLPInput) => void;
}

export function NodalVLPForm({ inputs, onChange }: NodalVLPFormProps) {
  const setField = <K extends keyof VLPInput>(key: K, value: VLPInput[K]) => {
    onChange({ ...inputs, [key]: value });
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          VLP
          <Badge variant="secondary" className="text-[10px] font-normal">
            Simplified
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Tubing size */}
        <div className="space-y-1">
          <Label className="text-xs">Tubing Size</Label>
          <Select
            value={String(inputs.tubing_id)}
            onValueChange={(v) => setField("tubing_id", parseFloat(v))}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TUBING_SIZES.map((t) => (
                <SelectItem key={t.value} value={String(t.value)} className="text-xs">
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Well geometry */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">TVD (ft)</Label>
            <Input
              type="number"
              value={inputs.tvd || ""}
              onChange={(e) => setField("tvd", parseFloat(e.target.value) || 0)}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">PWH (psia)</Label>
            <Input
              type="number"
              value={inputs.pwh || ""}
              onChange={(e) => setField("pwh", parseFloat(e.target.value) || 0)}
              className="h-8 text-xs"
            />
          </div>
        </div>

        {/* Fluid properties */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">API Gravity</Label>
            <Input
              type="number"
              value={inputs.api_gravity || ""}
              onChange={(e) => setField("api_gravity", parseFloat(e.target.value) || 0)}
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Gas SG</Label>
            <Input
              type="number"
              value={inputs.gas_gravity || ""}
              onChange={(e) => setField("gas_gravity", parseFloat(e.target.value) || 0)}
              className="h-8 text-xs"
              step="0.01"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Water Cut</Label>
            <Input
              type="number"
              value={inputs.water_cut}
              onChange={(e) => setField("water_cut", parseFloat(e.target.value) || 0)}
              className="h-8 text-xs"
              step="0.05"
              min={0}
              max={1}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">GOR (scf/STB)</Label>
            <Input
              type="number"
              value={inputs.gor || ""}
              onChange={(e) => setField("gor", parseFloat(e.target.value) || 0)}
              className="h-8 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Bo (RB/STB)</Label>
            <Input
              type="number"
              value={inputs.bo || ""}
              onChange={(e) => setField("bo", parseFloat(e.target.value) || 0)}
              className="h-8 text-xs"
              step="0.01"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">T_bh (°F)</Label>
            <Input
              type="number"
              value={inputs.t_bottomhole || ""}
              onChange={(e) => setField("t_bottomhole", parseFloat(e.target.value) || 0)}
              className="h-8 text-xs"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
