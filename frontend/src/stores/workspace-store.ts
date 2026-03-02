"use client";

import { create } from "zustand";
import type { FluidType, ChartScale } from "@/types/dca";
import type { AnalysisType, WellAnalysisResult } from "@/types/workspace";

interface WorkspaceState {
  // Project filtering
  activeProjectId: string | null;

  // Wells on the canvas (ordered — determines chart trace layering)
  canvasWellIds: string[];
  canvasWellNames: Record<string, string>;

  // Analysis configuration
  analysisType: AnalysisType;
  fluidType: FluidType;
  forecastMonths: number;
  economicLimit: number;
  chartScale: ChartScale;

  // Per-well results keyed by wellId
  results: Record<string, WellAnalysisResult>;

  // UI state
  isAnalyzing: boolean;
  wellPanelCollapsed: boolean;

  // Actions
  setActiveProject: (projectId: string | null) => void;
  addWellToCanvas: (wellId: string, wellName: string) => void;
  removeWellFromCanvas: (wellId: string) => void;
  clearCanvas: () => void;
  setAnalysisType: (type: AnalysisType) => void;
  setFluidType: (type: FluidType) => void;
  setForecastMonths: (months: number) => void;
  setEconomicLimit: (limit: number) => void;
  setChartScale: (scale: ChartScale) => void;
  setIsAnalyzing: (analyzing: boolean) => void;
  setWellResult: (wellId: string, result: WellAnalysisResult) => void;
  setBatchResults: (results: WellAnalysisResult[]) => void;
  clearResults: () => void;
  toggleWellPanel: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  activeProjectId: null,
  canvasWellIds: [],
  canvasWellNames: {},
  analysisType: "dca",
  fluidType: "oil",
  forecastMonths: 360,
  economicLimit: 5.0,
  chartScale: "semi-log",
  results: {},
  isAnalyzing: false,
  wellPanelCollapsed: false,

  setActiveProject: (projectId) =>
    set({ activeProjectId: projectId }),

  addWellToCanvas: (wellId, wellName) =>
    set((state) => {
      if (state.canvasWellIds.includes(wellId)) return state;
      if (state.canvasWellIds.length >= 20) return state;
      return {
        canvasWellIds: [...state.canvasWellIds, wellId],
        canvasWellNames: { ...state.canvasWellNames, [wellId]: wellName },
      };
    }),

  removeWellFromCanvas: (wellId) =>
    set((state) => ({
      canvasWellIds: state.canvasWellIds.filter((id) => id !== wellId),
    })),

  clearCanvas: () =>
    set({ canvasWellIds: [], results: {} }),

  setAnalysisType: (type) => set({ analysisType: type }),
  setFluidType: (type) => set({ fluidType: type }),
  setForecastMonths: (months) => set({ forecastMonths: months }),
  setEconomicLimit: (limit) => set({ economicLimit: limit }),
  setChartScale: (scale) => set({ chartScale: scale }),
  setIsAnalyzing: (analyzing) => set({ isAnalyzing: analyzing }),

  setWellResult: (wellId, result) =>
    set((state) => ({
      results: { ...state.results, [wellId]: result },
    })),

  setBatchResults: (results) =>
    set((state) => {
      const updated = { ...state.results };
      for (const r of results) {
        updated[r.well_id] = r;
      }
      return { results: updated };
    }),

  clearResults: () => set({ results: {} }),

  toggleWellPanel: () =>
    set((state) => ({ wellPanelCollapsed: !state.wellPanelCollapsed })),
}));
