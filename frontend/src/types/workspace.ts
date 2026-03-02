import type { DCAAutoFitResult, FluidType, ChartScale } from "./dca";
import type { PVTCalculateResponse, PVTPoint } from "./pvt";

export type AnalysisType = "dca" | "pvt" | "production";

export interface BatchAnalysisRequest {
  well_ids: string[];
  analysis_type: AnalysisType;
  fluid_type?: string;
  forecast_months?: number;
  economic_limit?: number;
}

export interface ProductionDataPoint {
  production_date: string;
  oil_rate: number | null;
  gas_rate: number | null;
  water_rate: number | null;
  cum_oil: number | null;
  cum_gas: number | null;
  cum_water: number | null;
}

export interface WellPVTResult {
  bubble_point: number;
  rs_at_pb: number;
  bo_at_pb: number;
  mu_o_at_pb: number;
  inputs: Record<string, number>;
  table: PVTPoint[];
}

export interface WellAnalysisResult {
  well_id: string;
  well_name: string;
  status: "success" | "error" | "no_data";
  error?: string;
  dca?: DCAAutoFitResult[];
  pvt?: WellPVTResult;
  production?: ProductionDataPoint[];
}

export interface BatchAnalysisResponse {
  analysis_type: string;
  total_wells: number;
  succeeded: number;
  failed: number;
  results: WellAnalysisResult[];
}
