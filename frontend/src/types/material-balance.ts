export interface PressureStepInput {
  pressure: number;
  np_cum: number;
  gp_cum: number;
  wp_cum: number;
  wi_cum: number;
  gi_cum: number;
}

export interface PVTDataInput {
  pressure: number;
  bo: number;
  bg: number;
  bw: number;
  rs: number;
}

export type AquiferModelType = "none" | "pot" | "fetkovich" | "carter_tracy" | "veh";

export interface AquiferConfigInput {
  model: AquiferModelType;
  k: number;       // Aquifer permeability (md)
  phi: number;     // Aquifer porosity (fraction)
  mu_w: number;    // Water viscosity (cp)
  ct: number;      // Total compressibility (1/psi)
  re: number;      // Reservoir outer radius (ft)
  ra: number;      // Aquifer outer radius (ft)
  h: number;       // Net aquifer thickness (ft)
  theta: number;   // Encroachment angle (degrees)
  infinite: boolean; // VEH: infinite vs finite
}

export interface MaterialBalanceCalculateRequest {
  pressure_history: PressureStepInput[];
  pvt_data: PVTDataInput[];
  initial_pressure: number;
  boi: number;
  bgi: number;
  rsi: number;
  method: string; // "schilthuis" | "havlena_odeh" | "both"
  gas_cap_ratio?: number | null;
  swi?: number;
  cf?: number;
  cw?: number;
  aquifer?: AquiferConfigInput | null;
}

export interface AquiferPlotData {
  times: number[];
  We: number[];
  qw_rate: number[];
  p_aquifer: number[];
  model: string;
  pressures: number[];
}

export interface MaterialBalanceCalculateResponse {
  ooip: number | null;
  ogip: number | null;
  gas_cap_ratio: number | null;
  water_influx: number[];
  drive_mechanism: string;
  drive_indices: Record<string, number>;
  plot_data: {
    pressure_vs_production?: {
      pressures: number[];
      np_cum: number[];
    };
    f_vs_et?: {
      F: number[];
      Et: number[];
      regression_line?: {
        x: number[];
        y: number[];
        slope: number;
        intercept: number;
        r_squared: number;
      } | null;
    };
    campbell?: {
      np: number[];
      f_over_et: number[];
    };
    drive_indices?: {
      labels: string[];
      values: number[];
    };
    aquifer?: AquiferPlotData;
  };
  method: string;
  aquifer_model: string | null;
}

export interface MaterialBalanceAnalysis {
  id: string;
  well_id: string;
  team_id: string;
  project_id?: string | null;
  name: string;
  method: string;
  inputs: Record<string, unknown>;
  results: Record<string, unknown>;
  ooip: number | null;
  gas_cap_ratio: number | null;
  drive_mechanism: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface MaterialBalanceCreate {
  name: string;
  method: string;
  inputs: Record<string, unknown>;
  results: Record<string, unknown>;
  ooip?: number | null;
  gas_cap_ratio?: number | null;
  drive_mechanism?: string | null;
}

// Method options
export const MB_METHODS = {
  schilthuis: "Schilthuis (1936)",
  havlena_odeh: "Havlena-Odeh (1963)",
  both: "Both Methods",
} as const;

// Aquifer model options
export const AQUIFER_MODELS: Record<AquiferModelType, string> = {
  none: "No Aquifer",
  pot: "Pot (Tank)",
  fetkovich: "Fetkovich (PSS)",
  carter_tracy: "Carter-Tracy",
  veh: "Van Everdingen-Hurst",
} as const;

export const DEFAULT_AQUIFER_CONFIG: AquiferConfigInput = {
  model: "none",
  k: 100,
  phi: 0.2,
  mu_w: 0.5,
  ct: 6e-6,
  re: 5000,
  ra: 50000,
  h: 100,
  theta: 360,
  infinite: true,
};
