"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import type { SensitivityParamInput } from "@/types/nodal";
import { SENSITIVITY_PARAMETERS } from "@/types/nodal";

interface NodalSensitivityConfigProps {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  params: SensitivityParamInput[];
  onParamsChange: (params: SensitivityParamInput[]) => void;
}

/** Individual row with local text state — only parses to numbers on blur. */
function SensitivityParamRow({
  sp,
  idx,
  onParamChange,
  onValuesCommit,
  onRemove,
}: {
  sp: SensitivityParamInput;
  idx: number;
  onParamChange: (idx: number, param: string) => void;
  onValuesCommit: (idx: number, values: number[]) => void;
  onRemove: (idx: number) => void;
}) {
  const [rawText, setRawText] = useState(sp.values.join(", "));

  // Sync raw text when external state changes (e.g. loading saved analysis)
  useEffect(() => {
    setRawText(sp.values.join(", "));
  }, [sp.values.length]); // only re-sync on length change, not every render

  const commitValues = () => {
    const parsed = rawText
      .split(",")
      .map((v) => parseFloat(v.trim()))
      .filter((v) => !isNaN(v));
    onValuesCommit(idx, parsed);
  };

  return (
    <div className="space-y-1 rounded-md border p-2">
      <div className="flex items-center gap-1">
        <Select
          value={sp.parameter}
          onValueChange={(v) => onParamChange(idx, v)}
        >
          <SelectTrigger className="h-7 text-xs flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SENSITIVITY_PARAMETERS.map((p) => (
              <SelectItem key={p.value} value={p.value} className="text-xs">
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onRemove(idx)}
          className="h-7 w-7 p-0"
        >
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>
      <div className="space-y-1">
        <Label className="text-[10px] text-muted-foreground">
          Values (comma-separated)
        </Label>
        <Input
          type="text"
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          onBlur={commitValues}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitValues();
          }}
          placeholder="e.g. 2000, 2500, 3000, 3500"
          className="h-7 text-xs"
        />
      </div>
    </div>
  );
}

export function NodalSensitivityConfig({
  enabled,
  onEnabledChange,
  params,
  onParamsChange,
}: NodalSensitivityConfigProps) {
  const addParam = () => {
    const used = new Set(params.map((p) => p.parameter));
    const available = SENSITIVITY_PARAMETERS.find((sp) => !used.has(sp.value));
    if (!available) return;
    onParamsChange([
      ...params,
      { parameter: available.value as SensitivityParamInput["parameter"], values: [] },
    ]);
  };

  const removeParam = (idx: number) => {
    onParamsChange(params.filter((_, i) => i !== idx));
  };

  const handleParamChange = (idx: number, param: string) => {
    const updated = [...params];
    updated[idx] = { ...updated[idx], parameter: param as SensitivityParamInput["parameter"] };
    onParamsChange(updated);
  };

  const handleValuesCommit = (idx: number, values: number[]) => {
    const updated = [...params];
    updated[idx] = { ...updated[idx], values };
    onParamsChange(updated);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <Checkbox
            checked={enabled}
            onCheckedChange={(c) => onEnabledChange(!!c)}
            id="sens-toggle"
          />
          <label htmlFor="sens-toggle" className="cursor-pointer">
            Sensitivity
          </label>
        </CardTitle>
      </CardHeader>
      {enabled && (
        <CardContent className="space-y-3">
          {params.map((sp, idx) => (
            <SensitivityParamRow
              key={idx}
              sp={sp}
              idx={idx}
              onParamChange={handleParamChange}
              onValuesCommit={handleValuesCommit}
              onRemove={removeParam}
            />
          ))}
          {params.length < SENSITIVITY_PARAMETERS.length && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addParam}
              className="w-full h-7 text-xs"
            >
              <Plus className="mr-1 h-3 w-3" />
              Add Parameter
            </Button>
          )}
        </CardContent>
      )}
    </Card>
  );
}
