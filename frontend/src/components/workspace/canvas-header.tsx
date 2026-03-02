"use client";

import { Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWorkspaceStore } from "@/stores/workspace-store";
import type { AnalysisType } from "@/types/workspace";
import type { FluidType, ChartScale } from "@/types/dca";
import { cn } from "@/lib/utils";

const ANALYSIS_TABS: { value: AnalysisType; label: string }[] = [
  { value: "dca", label: "Decline Curves" },
  { value: "pvt", label: "PVT" },
  { value: "production", label: "Production" },
];

interface CanvasHeaderProps {
  onAnalyze: () => void;
}

export function CanvasHeader({ onAnalyze }: CanvasHeaderProps) {
  const {
    analysisType,
    setAnalysisType,
    fluidType,
    setFluidType,
    chartScale,
    setChartScale,
    isAnalyzing,
    canvasWellIds,
  } = useWorkspaceStore();

  const hasWells = canvasWellIds.length > 0;

  return (
    <div className="flex items-center justify-between pb-3">
      {/* Analysis type tabs */}
      <div className="flex items-center rounded-lg bg-muted/50 p-0.5">
        {ANALYSIS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setAnalysisType(tab.value)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-all",
              analysisType === tab.value
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        {/* Fluid type — shown for DCA and Production */}
        {(analysisType === "dca" || analysisType === "production") && (
          <Select
            value={fluidType}
            onValueChange={(v) => setFluidType(v as FluidType)}
          >
            <SelectTrigger className="h-7 w-[80px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="oil">Oil</SelectItem>
              <SelectItem value="gas">Gas</SelectItem>
              <SelectItem value="water">Water</SelectItem>
              <SelectItem value="boe">BOE</SelectItem>
            </SelectContent>
          </Select>
        )}

        {/* Chart scale — shown for DCA */}
        {analysisType === "dca" && (
          <Select
            value={chartScale}
            onValueChange={(v) => setChartScale(v as ChartScale)}
          >
            <SelectTrigger className="h-7 w-[100px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="linear">Linear</SelectItem>
              <SelectItem value="semi-log">Semi-Log</SelectItem>
              <SelectItem value="log-log">Log-Log</SelectItem>
            </SelectContent>
          </Select>
        )}

        {/* Analyze button */}
        <Button
          size="sm"
          className="h-7 gap-1.5 text-xs"
          onClick={onAnalyze}
          disabled={!hasWells || isAnalyzing}
        >
          {isAnalyzing ? (
            <>
              <RotateCcw className="size-3 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Play className="size-3" />
              Analyze
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
