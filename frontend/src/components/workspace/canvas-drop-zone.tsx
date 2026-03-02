"use client";

import { useDroppable } from "@dnd-kit/core";
import { X, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { getWellColor } from "./well-color-utils";
import { cn } from "@/lib/utils";

export function CanvasDropZone() {
  const { canvasWellIds, canvasWellNames, removeWellFromCanvas, results, isAnalyzing } =
    useWorkspaceStore();
  const { setNodeRef, isOver } = useDroppable({ id: "canvas-drop-zone" });

  if (canvasWellIds.length === 0) {
    return (
      <div
        ref={setNodeRef}
        className={cn(
          "flex h-20 items-center justify-center rounded-lg border-2 border-dashed transition-colors",
          isOver
            ? "border-primary/50 bg-primary/5"
            : "border-muted-foreground/20"
        )}
      >
        <div className="flex items-center gap-2 text-muted-foreground">
          <Layers className="size-4" />
          <span className="text-xs">
            Drag wells here or click + to add them to the workspace
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-wrap items-center gap-1.5 rounded-lg py-2 transition-colors",
        isOver && "bg-primary/5"
      )}
    >
      {canvasWellIds.map((wellId, index) => {
        const name = canvasWellNames[wellId] || "Well";
        const color = getWellColor(index);
        const result = results[wellId];
        const isRunning = isAnalyzing && !result;
        const hasError = result?.status === "error";

        return (
          <Badge
            key={wellId}
            variant="outline"
            className={cn(
              "gap-1.5 pl-1.5 pr-1 py-0.5 text-xs font-medium transition-all",
              isRunning && "animate-pulse"
            )}
          >
            <span
              className="inline-block size-2 rounded-full shrink-0"
              style={{ backgroundColor: color }}
            />
            <span className="max-w-[120px] truncate">{name}</span>
            {hasError && (
              <span className="text-[9px] text-destructive">!</span>
            )}
            <button
              onClick={() => removeWellFromCanvas(wellId)}
              className="ml-0.5 rounded-sm p-0.5 hover:bg-muted"
            >
              <X className="size-2.5" />
            </button>
          </Badge>
        );
      })}
    </div>
  );
}
