"use client";

import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { useWorkspaceStore } from "@/stores/workspace-store";
import type {
  BatchAnalysisRequest,
  BatchAnalysisResponse,
} from "@/types/workspace";

export function useBatchAnalysis() {
  const { setBatchResults, setIsAnalyzing } = useWorkspaceStore();

  return useMutation({
    mutationFn: (data: BatchAnalysisRequest) =>
      api.post<BatchAnalysisResponse>("/analysis/batch", data),

    onMutate: () => {
      setIsAnalyzing(true);
    },

    onSuccess: (response) => {
      if (response?.data?.results) {
        setBatchResults(response.data.results);
      }
      setIsAnalyzing(false);
    },

    onError: () => {
      setIsAnalyzing(false);
    },
  });
}
