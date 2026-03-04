"use client";

import { useCallback, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Upload, FlaskConical } from "lucide-react";
import { MB_METHODS } from "@/types/material-balance";
import type {
  MaterialBalanceCalculateRequest,
  PressureStepInput,
  PVTDataInput,
} from "@/types/material-balance";
import { useAvailablePVTStudies } from "@/hooks/use-pvt";
import type { PVTStudy, PVTPoint } from "@/types/pvt";

interface MaterialBalanceInputFormProps {
  inputs: MaterialBalanceCalculateRequest;
  onChange: (inputs: MaterialBalanceCalculateRequest) => void;
  wellId?: string;
  projectPopulated?: boolean;
}

function parsePressureHistoryCSV(text: string): PressureStepInput[] {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  const delimiter = lines[0].includes("\t") ? "\t" : ",";
  const headers = lines[0].split(delimiter).map((h) => h.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_"));

  const colMap: Record<string, keyof PressureStepInput> = {
    pressure: "pressure", p: "pressure", pres: "pressure",
    np_cum: "np_cum", np: "np_cum", cum_oil: "np_cum",
    gp_cum: "gp_cum", gp: "gp_cum", cum_gas: "gp_cum",
    wp_cum: "wp_cum", wp: "wp_cum", cum_water: "wp_cum",
    wi_cum: "wi_cum", wi: "wi_cum",
    gi_cum: "gi_cum", gi: "gi_cum",
  };

  const mapping: { col: number; field: keyof PressureStepInput }[] = [];
  headers.forEach((h, i) => {
    const field = colMap[h];
    if (field) mapping.push({ col: i, field });
  });

  if (!mapping.some((m) => m.field === "pressure")) return [];

  const rows: PressureStepInput[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(delimiter);
    const row: PressureStepInput = { pressure: 0, np_cum: 0, gp_cum: 0, wp_cum: 0, wi_cum: 0, gi_cum: 0 };
    let valid = true;
    for (const m of mapping) {
      const val = parseFloat(cells[m.col]?.trim());
      if (m.field === "pressure" && isNaN(val)) { valid = false; break; }
      row[m.field] = isNaN(val) ? 0 : val;
    }
    if (valid && row.pressure > 0) rows.push(row);
  }
  return rows;
}

export function MaterialBalanceInputForm({
  inputs,
  onChange,
  wellId,
  projectPopulated,
}: MaterialBalanceInputFormProps) {
  const csvFileRef = useRef<HTMLInputElement>(null);
  const [showPVTImport, setShowPVTImport] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const { data: pvtStudiesData } = useAvailablePVTStudies(wellId || "");
  const availablePVTStudies = pvtStudiesData?.data || [];

  const handleCSVUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string;
        if (!text?.trim()) {
          setImportMsg("CSV file is empty");
          return;
        }
        const rows = parsePressureHistoryCSV(text);
        if (rows.length < 3) {
          setImportMsg("Need at least 3 valid rows. Columns: pressure, np_cum, gp_cum, wp_cum");
          return;
        }
        onChange({ ...inputs, pressure_history: rows });
        setImportMsg(`Imported ${rows.length} pressure steps`);
        setTimeout(() => setImportMsg(null), 3000);
      };
      reader.readAsText(file);
      e.target.value = "";
    },
    [inputs, onChange],
  );

  const handleImportPVT = useCallback(
    (study: PVTStudy) => {
      const table = study.results?.table;
      if (!table || !Array.isArray(table) || table.length === 0) {
        setImportMsg("PVT study has no table data");
        return;
      }
      const pvtData: PVTDataInput[] = table.map((pt: PVTPoint) => ({
        pressure: pt.pressure,
        bo: pt.bo,
        bg: pt.bg,
        bw: 1.0,
        rs: pt.rs,
      }));
      onChange({ ...inputs, pvt_data: pvtData });
      setShowPVTImport(false);
      setImportMsg(`Imported ${pvtData.length} PVT points from "${study.name}"`);
      setTimeout(() => setImportMsg(null), 3000);
    },
    [inputs, onChange],
  );

  const updateField = useCallback(
    (field: keyof MaterialBalanceCalculateRequest, value: unknown) => {
      onChange({ ...inputs, [field]: value });
    },
    [inputs, onChange],
  );

  const updatePressureStep = useCallback(
    (index: number, field: keyof PressureStepInput, value: number) => {
      const updated = [...inputs.pressure_history];
      updated[index] = { ...updated[index], [field]: value };
      onChange({ ...inputs, pressure_history: updated });
    },
    [inputs, onChange],
  );

  const addPressureStep = useCallback(() => {
    onChange({
      ...inputs,
      pressure_history: [
        ...inputs.pressure_history,
        { pressure: 0, np_cum: 0, gp_cum: 0, wp_cum: 0, wi_cum: 0, gi_cum: 0 },
      ],
    });
  }, [inputs, onChange]);

  const removePressureStep = useCallback(
    (index: number) => {
      const updated = inputs.pressure_history.filter((_, i) => i !== index);
      onChange({ ...inputs, pressure_history: updated });
    },
    [inputs, onChange],
  );

  const updatePVTRow = useCallback(
    (index: number, field: keyof PVTDataInput, value: number) => {
      const updated = [...inputs.pvt_data];
      updated[index] = { ...updated[index], [field]: value };
      onChange({ ...inputs, pvt_data: updated });
    },
    [inputs, onChange],
  );

  const addPVTRow = useCallback(() => {
    onChange({
      ...inputs,
      pvt_data: [
        ...inputs.pvt_data,
        { pressure: 0, bo: 1.0, bg: 0.001, bw: 1.0, rs: 0 },
      ],
    });
  }, [inputs, onChange]);

  const removePVTRow = useCallback(
    (index: number) => {
      const updated = inputs.pvt_data.filter((_, i) => i !== index);
      onChange({ ...inputs, pvt_data: updated });
    },
    [inputs, onChange],
  );

  return (
    <div className="space-y-3">
      {importMsg && (
        <div className="rounded-md border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs text-primary">
          {importMsg}
        </div>
      )}
      {/* Method Selector */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Method</CardTitle>
        </CardHeader>
        <CardContent>
          <Select
            value={inputs.method}
            onValueChange={(v) => updateField("method", v)}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(MB_METHODS).map(([key, label]) => (
                <SelectItem key={key} value={key} className="text-xs">
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Reservoir Parameters */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <CardTitle className="text-sm">Reservoir Parameters</CardTitle>
            {projectPopulated && (
              <Badge variant="secondary" className="h-4 text-[9px] px-1.5">
                From Project
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Pi (psia)</Label>
              <Input
                type="number"
                step={10}
                value={inputs.initial_pressure}
                onChange={(e) =>
                  updateField(
                    "initial_pressure",
                    parseFloat(e.target.value) || 0,
                  )
                }
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Boi (rb/stb)</Label>
              <Input
                type="number"
                step={0.001}
                value={inputs.boi}
                onChange={(e) =>
                  updateField("boi", parseFloat(e.target.value) || 1.0)
                }
                className="h-8 text-xs font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Bgi (rb/scf)</Label>
              <Input
                type="number"
                step={0.0001}
                value={inputs.bgi}
                onChange={(e) =>
                  updateField("bgi", parseFloat(e.target.value) || 0.001)
                }
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Rsi (scf/stb)</Label>
              <Input
                type="number"
                step={10}
                value={inputs.rsi}
                onChange={(e) =>
                  updateField("rsi", parseFloat(e.target.value) || 0)
                }
                className="h-8 text-xs font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">m (gas cap ratio)</Label>
              <Input
                type="number"
                step={0.1}
                value={inputs.gas_cap_ratio ?? 0}
                onChange={(e) => {
                  const val = e.target.value;
                  updateField(
                    "gas_cap_ratio",
                    val ? parseFloat(val) : null,
                  );
                }}
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Swi (frac)</Label>
              <Input
                type="number"
                step={0.01}
                min={0}
                max={1}
                value={inputs.swi ?? 0.2}
                onChange={(e) =>
                  updateField("swi", parseFloat(e.target.value) || 0.2)
                }
                className="h-8 text-xs font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Cf (1/psi)</Label>
              <Input
                type="number"
                step={0.000001}
                value={inputs.cf ?? 0.000003}
                onChange={(e) =>
                  updateField("cf", parseFloat(e.target.value) || 0)
                }
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Cw (1/psi)</Label>
              <Input
                type="number"
                step={0.000001}
                value={inputs.cw ?? 0.000003}
                onChange={(e) =>
                  updateField("cw", parseFloat(e.target.value) || 0)
                }
                className="h-8 text-xs font-mono"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pressure History Table */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">Pressure History</CardTitle>
            <div className="flex gap-1">
              <input
                ref={csvFileRef}
                type="file"
                accept=".csv,.txt"
                className="hidden"
                onChange={handleCSVUpload}
              />
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={() => csvFileRef.current?.click()}
              >
                <Upload className="mr-1 h-3 w-3" />
                CSV
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={addPressureStep}
              >
                <Plus className="mr-1 h-3 w-3" />
                Row
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {/* Header */}
            <div className="grid grid-cols-[1fr_1fr_1fr_1fr_24px] gap-1 text-[10px] font-medium text-muted-foreground">
              <span>P (psia)</span>
              <span>Np (stb)</span>
              <span>Gp (Mscf)</span>
              <span>Wp (stb)</span>
              <span />
            </div>
            {/* Rows */}
            {inputs.pressure_history.map((step, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_1fr_1fr_1fr_24px] gap-1"
              >
                <Input
                  type="number"
                  value={step.pressure}
                  onChange={(e) =>
                    updatePressureStep(
                      i,
                      "pressure",
                      parseFloat(e.target.value) || 0,
                    )
                  }
                  className="h-7 text-[11px] font-mono"
                />
                <Input
                  type="number"
                  value={step.np_cum}
                  onChange={(e) =>
                    updatePressureStep(
                      i,
                      "np_cum",
                      parseFloat(e.target.value) || 0,
                    )
                  }
                  className="h-7 text-[11px] font-mono"
                />
                <Input
                  type="number"
                  value={step.gp_cum}
                  onChange={(e) =>
                    updatePressureStep(
                      i,
                      "gp_cum",
                      parseFloat(e.target.value) || 0,
                    )
                  }
                  className="h-7 text-[11px] font-mono"
                />
                <Input
                  type="number"
                  value={step.wp_cum}
                  onChange={(e) =>
                    updatePressureStep(
                      i,
                      "wp_cum",
                      parseFloat(e.target.value) || 0,
                    )
                  }
                  className="h-7 text-[11px] font-mono"
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-6 p-0"
                  onClick={() => removePressureStep(i)}
                  disabled={inputs.pressure_history.length <= 2}
                >
                  <Trash2 className="h-3 w-3 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* PVT Data Table */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">PVT Data</CardTitle>
            <div className="flex gap-1">
              {wellId && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  onClick={() => setShowPVTImport(!showPVTImport)}
                >
                  <FlaskConical className="mr-1 h-3 w-3" />
                  Import PVT
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={addPVTRow}
              >
                <Plus className="mr-1 h-3 w-3" />
                Row
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* PVT Import Panel */}
          {showPVTImport && (
            <div className="mb-3 rounded-md border border-primary/20 bg-primary/5 p-2 space-y-1.5">
              <p className="text-[10px] font-medium text-muted-foreground">Select a PVT study to import Bo, Bg, Rs data:</p>
              {availablePVTStudies.length === 0 ? (
                <p className="text-[10px] text-muted-foreground">No PVT studies available. Go to the PVT tab and run a calculation — it will auto-save and appear here.</p>
              ) : (
                availablePVTStudies.map((study) => (
                  <Button
                    key={study.id}
                    variant="outline"
                    size="sm"
                    className="h-7 w-full justify-start text-xs"
                    onClick={() => handleImportPVT(study)}
                  >
                    {study.name}
                    <span className="ml-auto text-[10px] text-muted-foreground">
                      {study.results?.table?.length || 0} pts
                    </span>
                  </Button>
                ))
              )}
            </div>
          )}
          <div className="space-y-1">
            {/* Header */}
            <div className="grid grid-cols-[1fr_1fr_1fr_1fr_1fr_24px] gap-1 text-[10px] font-medium text-muted-foreground">
              <span>P (psia)</span>
              <span>Bo</span>
              <span>Bg</span>
              <span>Bw</span>
              <span>Rs</span>
              <span />
            </div>
            {/* Rows */}
            {inputs.pvt_data.map((row, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_1fr_1fr_1fr_1fr_24px] gap-1"
              >
                <Input
                  type="number"
                  value={row.pressure}
                  onChange={(e) =>
                    updatePVTRow(
                      i,
                      "pressure",
                      parseFloat(e.target.value) || 0,
                    )
                  }
                  className="h-7 text-[11px] font-mono"
                />
                <Input
                  type="number"
                  step={0.001}
                  value={row.bo}
                  onChange={(e) =>
                    updatePVTRow(
                      i,
                      "bo",
                      parseFloat(e.target.value) || 1.0,
                    )
                  }
                  className="h-7 text-[11px] font-mono"
                />
                <Input
                  type="number"
                  step={0.0001}
                  value={row.bg}
                  onChange={(e) =>
                    updatePVTRow(
                      i,
                      "bg",
                      parseFloat(e.target.value) || 0.001,
                    )
                  }
                  className="h-7 text-[11px] font-mono"
                />
                <Input
                  type="number"
                  step={0.001}
                  value={row.bw}
                  onChange={(e) =>
                    updatePVTRow(
                      i,
                      "bw",
                      parseFloat(e.target.value) || 1.0,
                    )
                  }
                  className="h-7 text-[11px] font-mono"
                />
                <Input
                  type="number"
                  step={1}
                  value={row.rs}
                  onChange={(e) =>
                    updatePVTRow(
                      i,
                      "rs",
                      parseFloat(e.target.value) || 0,
                    )
                  }
                  className="h-7 text-[11px] font-mono"
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-6 p-0"
                  onClick={() => removePVTRow(i)}
                  disabled={inputs.pvt_data.length <= 2}
                >
                  <Trash2 className="h-3 w-3 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
