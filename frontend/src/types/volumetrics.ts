// ── Deterministic ──

export interface DeterministicRequest {
  area_acres: number;
  net_pay_ft: number;
  porosity: number;
  water_saturation: number;
  fvf: number;
  fluid_type: "oil" | "gas";
  initial_pressure?: number | null;
  temperature?: number | null;
  z_factor?: number | null;
  run_sensitivity: boolean;
  variation_pct: number;
}

export interface SensitivityItem {
  variable: string;
  label: string;
  base_value: number;
  low_value: number;
  high_value: number;
  hip_at_low: number;
  hip_at_base: number;
  hip_at_high: number;
}

export interface DeterministicResult {
  hydrocarbon_in_place: number;
  unit: string;
  fluid_type: string;
  pore_volume_bbl: number;
  hc_pore_volume_bbl: number;
  inputs: Record<string, unknown>;
  sensitivity: SensitivityItem[] | null;
}

// ── Monte Carlo ──

export interface ParameterDistributionInput {
  name: string;
  dist_type: "triangular" | "normal" | "lognormal" | "uniform" | "beta";
  min_val?: number | null;
  mode_val?: number | null;
  max_val?: number | null;
  mean?: number | null;
  std?: number | null;
  alpha?: number | null;
  beta_param?: number | null;
  lower_bound?: number | null;
  upper_bound?: number | null;
}

export interface CorrelationPairInput {
  param_a: string;
  param_b: string;
  correlation: number;
}

export interface MonteCarloRequest {
  distributions: ParameterDistributionInput[];
  fluid_type: "oil" | "gas";
  n_iterations: number;
  seed?: number | null;
  correlations?: CorrelationPairInput[] | null;
  fvf?: number | null;
  initial_pressure?: number | null;
  temperature?: number | null;
  z_factor?: number | null;
}

export interface MonteCarloResult {
  p90: number;
  p50: number;
  p10: number;
  mean: number;
  std: number;
  histogram_bins: number[];
  histogram_counts: number[];
  cdf_values: number[];
  cdf_probabilities: number[];
  convergence_p50: number[];
  convergence_iterations: number[];
  n_iterations: number;
  fluid_type: string;
  unit: string;
}

// ── Cross-Check ──

export interface CrossCheckRequest {
  vol_hip: number;
  mb_hip?: number | null;
  dca_eur?: number | null;
  cumulative_production?: number;
}

export interface CrossCheckItem {
  method_a: string;
  method_b: string;
  value_a: number;
  value_b: number;
  difference_pct: number;
  status: "green" | "yellow" | "red";
  message: string;
  implied_rf: number | null;
}

export interface CrossCheckResult {
  comparisons: CrossCheckItem[];
}

// ── Saved Analysis ──

export interface VolumetricAnalysis {
  id: string;
  well_id: string;
  team_id: string;
  name: string;
  fluid_type: string;
  method: string;
  inputs: Record<string, unknown>;
  results: Record<string, unknown>;
  hip: number | null;
  p90: number | null;
  p50: number | null;
  p10: number | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface VolumetricAnalysisCreate {
  name: string;
  fluid_type: string;
  method: string;
  inputs: Record<string, unknown>;
  results: Record<string, unknown>;
  hip?: number | null;
  p90?: number | null;
  p50?: number | null;
  p10?: number | null;
}

// ── Constants ──

export const DRIVE_MECHANISMS = [
  { value: "solution_gas", label: "Solution Gas Drive" },
  { value: "gas_cap", label: "Gas Cap Drive" },
  { value: "water_drive", label: "Water Drive" },
  { value: "gravity_drainage", label: "Gravity Drainage" },
  { value: "gas_expansion", label: "Gas Expansion" },
  { value: "combination", label: "Combination Drive" },
] as const;

export const DISTRIBUTION_TYPES = [
  { value: "triangular", label: "Triangular" },
  { value: "normal", label: "Normal" },
  { value: "lognormal", label: "Log-Normal" },
  { value: "uniform", label: "Uniform" },
  { value: "beta", label: "Beta" },
] as const;

export const VOLUMETRIC_PARAMETERS = [
  { key: "area_acres", label: "Area (acres)", defaultMin: 400, defaultMode: 640, defaultMax: 900 },
  { key: "net_pay_ft", label: "Net Pay (ft)", defaultMin: 30, defaultMode: 50, defaultMax: 80 },
  { key: "porosity", label: "Porosity", defaultMin: 0.12, defaultMode: 0.18, defaultMax: 0.25 },
  { key: "water_saturation", label: "Sw", defaultMin: 0.20, defaultMode: 0.30, defaultMax: 0.40 },
  { key: "fvf", label: "FVF (Bo/Bg)", defaultMin: 1.10, defaultMode: 1.25, defaultMax: 1.45 },
] as const;
