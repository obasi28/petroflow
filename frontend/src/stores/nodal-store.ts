import { create } from "zustand";
import type {
  IPRInput,
  VLPInput,
  NodalAnalyzeResult,
  SensitivityParamInput,
} from "@/types/nodal";

/* ---------- Defaults ---------- */

export const DEFAULT_IPR_INPUTS: IPRInput = {
  model: "vogel",
  pr: 3000,
  q_test: 500,
  pwf_test: 2000,
  test_points: null,
  pb: null,
  fe: null,
  skin: null,
};

export const DEFAULT_VLP_INPUTS: VLPInput = {
  tubing_id: 2.992,
  tvd: 8000,
  pwh: 200,
  api_gravity: 35,
  gas_gravity: 0.75,
  water_cut: 0.0,
  gor: 500,
  bo: 1.2,
  t_surface: 100,
  t_bottomhole: 200,
};

/* ---------- Per-well state ---------- */

export type NodalChartView = "nodal" | "ipr_only" | "sensitivity";

export interface NodalWellState {
  iprInputs: IPRInput;
  vlpInputs: VLPInput;
  result: NodalAnalyzeResult | null;
  chartView: NodalChartView;
  runSensitivity: boolean;
  sensitivityParams: SensitivityParamInput[];
  studyName: string;
  autoLoaded: boolean;
}

function defaultWellState(): NodalWellState {
  return {
    iprInputs: { ...DEFAULT_IPR_INPUTS },
    vlpInputs: { ...DEFAULT_VLP_INPUTS },
    result: null,
    chartView: "nodal",
    runSensitivity: false,
    sensitivityParams: [],
    studyName: "",
    autoLoaded: false,
  };
}

/* ---------- Store interface ---------- */

interface NodalStoreState {
  wells: Record<string, NodalWellState>;
  getWellState: (wellId: string) => NodalWellState;
  setIPRInputs: (wellId: string, inputs: IPRInput) => void;
  setVLPInputs: (wellId: string, inputs: VLPInput) => void;
  setResult: (wellId: string, result: NodalAnalyzeResult | null) => void;
  setChartView: (wellId: string, view: NodalChartView) => void;
  setRunSensitivity: (wellId: string, run: boolean) => void;
  setSensitivityParams: (wellId: string, params: SensitivityParamInput[]) => void;
  setStudyName: (wellId: string, name: string) => void;
  setAutoLoaded: (wellId: string) => void;
  resetWell: (wellId: string) => void;
}

export const useNodalStore = create<NodalStoreState>((set, get) => ({
  wells: {},

  getWellState: (wellId) => get().wells[wellId] ?? defaultWellState(),

  setIPRInputs: (wellId, iprInputs) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), iprInputs } },
    })),

  setVLPInputs: (wellId, vlpInputs) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), vlpInputs } },
    })),

  setResult: (wellId, result) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), result } },
    })),

  setChartView: (wellId, chartView) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), chartView } },
    })),

  setRunSensitivity: (wellId, runSensitivity) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), runSensitivity } },
    })),

  setSensitivityParams: (wellId, sensitivityParams) =>
    set((s) => ({
      wells: { ...s.wells, [wellId]: { ...(s.wells[wellId] ?? defaultWellState()), sensitivityParams } },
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
