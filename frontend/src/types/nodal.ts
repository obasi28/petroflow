// ── IPR Types ──

export type IPRModelType = "vogel" | "fetkovich" | "jones" | "composite" | "standing";

export interface TestPoint {
  q: number;
  pwf: number;
}

export interface IPRInput {
  model: IPRModelType;
  pr: number;
  q_test?: number | null;
  pwf_test?: number | null;
  test_points?: TestPoint[] | null;
  pb?: number | null;
  fe?: number | null;
  skin?: number | null;
}

// ── VLP Types ──

export interface VLPInput {
  tubing_id: number;
  tvd: number;
  pwh: number;
  api_gravity: number;
  gas_gravity: number;
  water_cut: number;
  gor: number;
  bo: number;
  t_surface: number;
  t_bottomhole: number;
}

// ── Sensitivity ──

export interface SensitivityParamInput {
  parameter: "pr" | "skin" | "tubing_id" | "pwh" | "water_cut" | "gor";
  values: number[];
}

// ── Request ──

export interface NodalAnalyzeRequest {
  ipr: IPRInput;
  vlp: VLPInput;
  run_sensitivity?: boolean;
  sensitivity_params?: SensitivityParamInput[] | null;
}

// ── Response ──

export interface CurvePoint {
  q: number;
  pwf: number;
}

export interface OperatingPoint {
  q: number;
  pwf: number;
  found: boolean;
}

export interface SensitivityCase {
  label: string;
  value: number;
  ipr_curve: CurvePoint[];
  vlp_curve: CurvePoint[];
  operating_point: OperatingPoint;
}

export interface SensitivityFamily {
  parameter: string;
  cases: SensitivityCase[];
}

export interface NodalAnalyzeResult {
  ipr_model: string;
  ipr_curve: CurvePoint[];
  vlp_curve: CurvePoint[];
  operating_point: OperatingPoint;
  aof: number;
  j: number | null;
  sensitivities: SensitivityFamily[] | null;
  summary: Record<string, unknown>;
}

// ── Saved Analysis ──

export interface NodalAnalysis {
  id: string;
  well_id: string;
  team_id: string;
  name: string;
  ipr_model: string;
  inputs: Record<string, unknown>;
  results: Record<string, unknown>;
  q_op: number | null;
  pwf_op: number | null;
  aof: number | null;
  j_index: number | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface NodalAnalysisCreate {
  name: string;
  ipr_model: string;
  inputs: Record<string, unknown>;
  results: Record<string, unknown>;
  q_op?: number | null;
  pwf_op?: number | null;
  aof?: number | null;
  j_index?: number | null;
}

// ── Constants ──

export const IPR_MODELS = [
  { value: "vogel" as const, label: "Vogel", description: "Solution-gas drive (single test)" },
  { value: "fetkovich" as const, label: "Fetkovich", description: "Empirical (multi-point test)" },
  { value: "jones" as const, label: "Jones", description: "Non-Darcy / turbulent flow (multi-point)" },
  { value: "composite" as const, label: "Composite", description: "Linear above Pb + Vogel below Pb" },
  { value: "standing" as const, label: "Standing", description: "Flow efficiency correction" },
] as const;

export const TUBING_SIZES = [
  { value: 1.995, label: '2-3/8" (1.995" ID)' },
  { value: 2.441, label: '2-7/8" (2.441" ID)' },
  { value: 2.992, label: '3-1/2" (2.992" ID)' },
  { value: 3.958, label: '4-1/2" (3.958" ID)' },
  { value: 4.892, label: '5-1/2" (4.892" ID)' },
] as const;

export const SENSITIVITY_PARAMETERS = [
  { value: "pr", label: "Reservoir Pressure (psia)" },
  { value: "skin", label: "Skin Factor" },
  { value: "tubing_id", label: "Tubing ID (in)" },
  { value: "pwh", label: "Wellhead Pressure (psia)" },
  { value: "water_cut", label: "Water Cut" },
  { value: "gor", label: "GOR (scf/STB)" },
] as const;
