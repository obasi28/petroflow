import { create } from "zustand";
import type {
  DeterministicRequest,
  DeterministicResult,
  MonteCarloResult,
  ParameterDistributionInput,
} from "@/types/volumetrics";
import { VOLUMETRIC_PARAMETERS } from "@/types/volumetrics";

/* ---------- Defaults ---------- */
export const DEFAULT_DETERMINISTIC_INPUTS: DeterministicRequest = {
  area_acres: 640,
  net_pay_ft: 50,
  porosity: 0.18,
  water_saturation: 0.25,
  fvf: 1.25,
  fluid_type: "oil",
  initial_pressure: null,
  temperature: null,
  z_factor: null,
  run_sensitivity: true,
  variation_pct: 0.20,
};

export function defaultDistributions(): ParameterDistributionInput[] {
  return VOLUMETRIC_PARAMETERS.map((p) => ({
    name: p.key,
    dist_type: "triangular" as const,
    min_val: p.defaultMin,
    mode_val: p.defaultMode,
    max_val: p.defaultMax,
    mean: null,
    std: null,
    alpha: null,
    beta_param: null,
    lower_bound: null,
    upper_bound: null,
  }));
}

/* ---------- Per-well state ---------- */
export type AnalysisMode = "deterministic" | "probabilistic";
export type ChartMode = "histogram" | "cdf" | "convergence" | "tornado";

export interface VolWellState {
  mode: AnalysisMode;
  detInputs: DeterministicRequest;
  detResult: DeterministicResult | null;
  distributions: ParameterDistributionInput[];
  mcIterations: number;
  mcResult: MonteCarloResult | null;
  chartMode: ChartMode;
  studyName: string;
  autoLoaded: boolean;
}

function defaultWellState(): VolWellState {
  return {
    mode: "deterministic",
    detInputs: { ...DEFAULT_DETERMINISTIC_INPUTS },
    detResult: null,
    distributions: defaultDistributions(),
    mcIterations: 10000,
    mcResult: null,
    chartMode: "tornado",
    studyName: "",
    autoLoaded: false,
  };
}

/* ---------- Store interface ---------- */
interface VolStoreState {
  wells: Record<string, VolWellState>;
  getWellState: (wellId: string) => VolWellState;
  setMode: (wellId: string, mode: AnalysisMode) => void;
  setDetInputs: (wellId: string, inputs: DeterministicRequest) => void;
  setDetResult: (wellId: string, result: DeterministicResult | null) => void;
  setDistributions: (wellId: string, dists: ParameterDistributionInput[]) => void;
  setMcIterations: (wellId: string, n: number) => void;
  setMcResult: (wellId: string, result: MonteCarloResult | null) => void;
  setChartMode: (wellId: string, mode: ChartMode) => void;
  setStudyName: (wellId: string, name: string) => void;
  setAutoLoaded: (wellId: string) => void;
  resetWell: (wellId: string) => void;
}

export const useVolumetricsStore = create<VolStoreState>((set, get) => ({
  wells: {},

  getWellState: (wellId) => get().wells[wellId] ?? defaultWellState(),

  setMode: (wellId, mode) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), mode } },
    })),

  setDetInputs: (wellId, detInputs) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), detInputs } },
    })),

  setDetResult: (wellId, detResult) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), detResult } },
    })),

  setDistributions: (wellId, distributions) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), distributions } },
    })),

  setMcIterations: (wellId, mcIterations) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), mcIterations } },
    })),

  setMcResult: (wellId, mcResult) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), mcResult } },
    })),

  setChartMode: (wellId, chartMode) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), chartMode } },
    })),

  setStudyName: (wellId, studyName) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), studyName } },
    })),

  setAutoLoaded: (wellId) =>
    set((s) => ({
      wells: {
        ...s.wells,
        [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), autoLoaded: true },
      },
    })),

  resetWell: (wellId) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: defaultWellState() },
    })),
}));
