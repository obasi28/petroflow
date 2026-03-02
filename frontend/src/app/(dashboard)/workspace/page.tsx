"use client";

import { useEffect, useRef, useCallback } from "react";
import { DndContext, DragEndEvent, DragOverlay, closestCenter } from "@dnd-kit/core";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { useWells } from "@/hooks/use-wells";
import { useBatchAnalysis } from "@/hooks/use-workspace";
import { ProjectRibbon } from "@/components/workspace/project-ribbon";
import { WellPanel } from "@/components/workspace/well-panel";
import { CanvasHeader } from "@/components/workspace/canvas-header";
import { CanvasDropZone } from "@/components/workspace/canvas-drop-zone";
import { WorkspaceChart } from "@/components/workspace/workspace-chart";
import { WorkspaceTable } from "@/components/workspace/workspace-table";

export default function WorkspacePage() {
  const store = useWorkspaceStore();
  const batchAnalysis = useBatchAnalysis();
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch wells, optionally filtered by project
  const { data: wellsData } = useWells({
    per_page: 200,
    ...(store.activeProjectId ? { project_id: store.activeProjectId } : {}),
  });
  const wells = wellsData?.data || [];

  // Auto-analysis: debounced trigger when canvas or settings change
  const runAnalysis = useCallback(() => {
    if (store.canvasWellIds.length === 0) return;
    batchAnalysis.mutate({
      well_ids: store.canvasWellIds,
      analysis_type: store.analysisType,
      fluid_type: store.fluidType,
      forecast_months: store.forecastMonths,
      economic_limit: store.economicLimit,
    });
  }, [
    store.canvasWellIds,
    store.analysisType,
    store.fluidType,
    store.forecastMonths,
    store.economicLimit,
    batchAnalysis,
  ]);

  // Debounce auto-analysis by 400ms
  useEffect(() => {
    if (store.canvasWellIds.length === 0) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(runAnalysis, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.canvasWellIds, store.analysisType, store.fluidType]);

  // DnD: handle well dropped onto canvas
  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over?.id === "canvas-drop-zone" && active.data.current) {
      const { wellId, wellName } = active.data.current as {
        wellId: string;
        wellName: string;
      };
      if (!store.canvasWellIds.includes(wellId)) {
        store.addWellToCanvas(wellId, wellName);
      }
    }
  }

  return (
    <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <div className="flex h-[calc(100vh-4rem)] flex-col -m-6">
        <ProjectRibbon />

        <div className="flex flex-1 overflow-hidden">
          <WellPanel wells={wells} />

          {/* Main canvas area */}
          <div className="flex flex-1 flex-col overflow-auto">
            <div className="space-y-3 p-4">
              <CanvasHeader onAnalyze={runAnalysis} />
              <CanvasDropZone />
              <WorkspaceChart />
              <WorkspaceTable wells={wells} />
            </div>
          </div>
        </div>
      </div>

      {/* Drag overlay — shows a ghost of the well being dragged */}
      <DragOverlay>
        <div className="rounded-md border bg-background px-3 py-1.5 shadow-lg">
          <p className="text-xs font-medium">Moving well...</p>
        </div>
      </DragOverlay>
    </DndContext>
  );
}
