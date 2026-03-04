"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2 } from "lucide-react";
import type { TestPoint } from "@/types/nodal";

interface NodalTestPointsTableProps {
  points: TestPoint[];
  onChange: (points: TestPoint[]) => void;
}

export function NodalTestPointsTable({ points, onChange }: NodalTestPointsTableProps) {
  const addRow = () => {
    onChange([...points, { q: 0, pwf: 0 }]);
  };

  const removeRow = (idx: number) => {
    if (points.length <= 2) return;
    onChange(points.filter((_, i) => i !== idx));
  };

  const updateRow = (idx: number, field: keyof TestPoint, value: string) => {
    const updated = [...points];
    updated[idx] = { ...updated[idx], [field]: parseFloat(value) || 0 };
    onChange(updated);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs">Test Points (min 2)</Label>
        <Button type="button" variant="ghost" size="sm" onClick={addRow} className="h-6 px-2 text-xs">
          <Plus className="mr-1 h-3 w-3" />
          Add
        </Button>
      </div>
      <div className="space-y-1">
        <div className="grid grid-cols-[1fr_1fr_32px] gap-1 text-[10px] text-muted-foreground px-1">
          <span>q (STB/d)</span>
          <span>Pwf (psia)</span>
          <span />
        </div>
        {points.map((pt, idx) => (
          <div key={idx} className="grid grid-cols-[1fr_1fr_32px] gap-1">
            <Input
              type="number"
              value={pt.q || ""}
              onChange={(e) => updateRow(idx, "q", e.target.value)}
              className="h-7 text-xs"
              min={0}
            />
            <Input
              type="number"
              value={pt.pwf || ""}
              onChange={(e) => updateRow(idx, "pwf", e.target.value)}
              className="h-7 text-xs"
              min={0}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => removeRow(idx)}
              disabled={points.length <= 2}
              className="h-7 w-7 p-0"
            >
              <Trash2 className="h-3 w-3 text-muted-foreground" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
