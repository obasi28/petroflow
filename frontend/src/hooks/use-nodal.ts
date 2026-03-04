"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type {
  NodalAnalyzeRequest,
  NodalAnalyzeResult,
  NodalAnalysis,
  NodalAnalysisCreate,
} from "@/types/nodal";

export function useAnalyzeNodal(wellId: string) {
  return useMutation({
    mutationFn: (data: NodalAnalyzeRequest) =>
      api.post<NodalAnalyzeResult>(
        `/wells/${wellId}/nodal/analyze`,
        data,
      ),
  });
}

export function useNodalAnalyses(wellId: string) {
  return useQuery({
    queryKey: ["nodal", wellId],
    queryFn: () =>
      api.get<NodalAnalysis[]>(`/wells/${wellId}/nodal`),
    enabled: !!wellId,
  });
}

export function useSaveNodalAnalysis(wellId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: NodalAnalysisCreate) =>
      api.post<NodalAnalysis>(`/wells/${wellId}/nodal`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["nodal", wellId] });
    },
  });
}

export function useDeleteNodalAnalysis(wellId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (analysisId: string) =>
      api.del(`/wells/${wellId}/nodal/${analysisId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["nodal", wellId] });
    },
  });
}
