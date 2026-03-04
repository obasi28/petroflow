"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type {
  DeterministicRequest,
  DeterministicResult,
  MonteCarloRequest,
  MonteCarloResult,
  CrossCheckRequest,
  CrossCheckResult,
  VolumetricAnalysis,
  VolumetricAnalysisCreate,
} from "@/types/volumetrics";

export function useCalculateDeterministic(wellId: string) {
  return useMutation({
    mutationFn: (data: DeterministicRequest) =>
      api.post<DeterministicResult>(
        `/wells/${wellId}/volumetrics/calculate`,
        data,
      ),
  });
}

export function useCalculateMonteCarlo(wellId: string) {
  return useMutation({
    mutationFn: (data: MonteCarloRequest) =>
      api.post<MonteCarloResult>(
        `/wells/${wellId}/volumetrics/monte-carlo`,
        data,
      ),
  });
}

export function useCrossCheck(wellId: string) {
  return useMutation({
    mutationFn: (data: CrossCheckRequest) =>
      api.post<CrossCheckResult>(
        `/wells/${wellId}/volumetrics/crosscheck`,
        data,
      ),
  });
}

export function useVolumetricAnalyses(wellId: string) {
  return useQuery({
    queryKey: ["volumetrics", wellId],
    queryFn: () =>
      api.get<VolumetricAnalysis[]>(`/wells/${wellId}/volumetrics`),
    enabled: !!wellId,
  });
}

export function useSaveVolumetricAnalysis(wellId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: VolumetricAnalysisCreate) =>
      api.post<VolumetricAnalysis>(`/wells/${wellId}/volumetrics`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["volumetrics", wellId] });
    },
  });
}

export function useDeleteVolumetricAnalysis(wellId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (analysisId: string) =>
      api.del(`/wells/${wellId}/volumetrics/${analysisId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["volumetrics", wellId] });
    },
  });
}
