"use client";

import { useCallback, useEffect } from "react";
import { useParams } from "next/navigation";
import {
  useCalculateDeterministic,
  useCalculateMonteCarlo,
  useVolumetricAnalyses,
  useSaveVolumetricAnalysis,
  useDeleteVolumetricAnalysis,
} from "@/hooks/use-volumetrics";
import { useVolumetricsStore } from "@/stores/volumetrics-store";
import { VolumetricInputForm } from "@/components/volumetrics/volumetric-input-form";
import { DistributionInputForm } from "@/components/volumetrics/distribution-input-form";
import {
  DeterministicResultCards,
  MonteCarloResultCards,
} from "@/components/volumetrics/volumetric-results-cards";
import { ProbabilityChart } from "@/components/volumetrics/probability-chart";
import { SensitivityTornado } from "@/components/volumetrics/sensitivity-tornado";
import { CrossCheckPanel } from "@/components/volumetrics/crosscheck-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Loader2,
  Play,
  Save,
  BarChart3,
  Dice5,
  Trash2,
} from "lucide-react";
import type { VolumetricAnalysis, CrossCheckItem } from "@/types/volumetrics";

export default function VolumetricsPage() {
  const params = useParams();
  const wellId = params.wellId as string;

  const store = useVolumetricsStore();
  const state = store.getWellState(wellId);

  const detMutation = useCalculateDeterministic(wellId);
  const mcMutation = useCalculateMonteCarlo(wellId);
  const saveMutation = useSaveVolumetricAnalysis(wellId);
  const deleteMutation = useDeleteVolumetricAnalysis(wellId);
  const { data: savedData } = useVolumetricAnalyses(wellId);
  const savedAnalyses = savedData?.data ?? [];

  // Auto-load most recent saved analysis
  useEffect(() => {
    if (!state.autoLoaded && savedAnalyses.length > 0 && !state.detResult && !state.mcResult) {
      store.setAutoLoaded(wellId);
      const latest = savedAnalyses[0];
      if (latest.method === "probabilistic" && latest.results) {
        store.setMode(wellId, "probabilistic");
        store.setMcResult(wellId, latest.results as never);
      } else if (latest.results) {
        store.setMode(wellId, "deterministic");
        store.setDetResult(wellId, latest.results as never);
      }
    }
  }, [savedAnalyses, state.autoLoaded, state.detResult, state.mcResult, wellId, store]);

  const handleCalculateDet = useCallback(() => {
    detMutation.mutate(state.detInputs, {
      onSuccess: (response) => {
        if (response.data) {
          store.setDetResult(wellId, response.data);
          const hip = response.data.hydrocarbon_in_place;
          const label = response.data.fluid_type === "oil" ? "OOIP" : "OGIP";
          toast.success(
            `${label} = ${(hip / 1e6).toFixed(2)} MM${response.data.unit}`,
          );
        }
      },
      onError: () => toast.error("Deterministic calculation failed"),
    });
  }, [state.detInputs, detMutation, wellId, store]);

  const handleCalculateMC = useCallback(() => {
    mcMutation.mutate(
      {
        distributions: state.distributions,
        fluid_type: state.detInputs.fluid_type,
        n_iterations: state.mcIterations,
        seed: 42,
        fvf: null,
      },
      {
        onSuccess: (response) => {
          if (response.data) {
            store.setMcResult(wellId, response.data);
            toast.success(
              `Monte Carlo complete: P50 = ${(response.data.p50 / 1e6).toFixed(2)} MM${response.data.unit}`,
            );
          }
        },
        onError: () => toast.error("Monte Carlo simulation failed"),
      },
    );
  }, [state.distributions, state.detInputs.fluid_type, state.mcIterations, mcMutation, wellId, store]);

  const handleSave = useCallback(() => {
    const name = state.studyName.trim();
    if (!name) {
      toast.error("Enter a study name");
      return;
    }
    const isDet = state.mode === "deterministic";
    const result = isDet ? state.detResult : state.mcResult;
    if (!result) {
      toast.error("Run a calculation first");
      return;
    }

    saveMutation.mutate(
      {
        name,
        fluid_type: state.detInputs.fluid_type,
        method: state.mode,
        inputs: isDet ? (state.detInputs as unknown as Record<string, unknown>) : { distributions: state.distributions },
        results: result as unknown as Record<string, unknown>,
        hip: isDet && state.detResult ? state.detResult.hydrocarbon_in_place : null,
        p90: !isDet && state.mcResult ? state.mcResult.p90 : null,
        p50: !isDet && state.mcResult ? state.mcResult.p50 : null,
        p10: !isDet && state.mcResult ? state.mcResult.p10 : null,
      },
      {
        onSuccess: () => {
          toast.success("Analysis saved");
          store.setStudyName(wellId, "");
        },
        onError: () => toast.error("Failed to save analysis"),
      },
    );
  }, [state, saveMutation, wellId, store]);

  const handleLoadAnalysis = useCallback(
    (analysis: VolumetricAnalysis) => {
      if (analysis.method === "probabilistic") {
        store.setMode(wellId, "probabilistic");
        store.setMcResult(wellId, analysis.results as never);
      } else {
        store.setMode(wellId, "deterministic");
        store.setDetResult(wellId, analysis.results as never);
      }
      toast.success(`Loaded: ${analysis.name}`);
    },
    [wellId, store],
  );

  const handleDelete = useCallback(
    (id: string) => {
      deleteMutation.mutate(id, {
        onSuccess: () => toast.success("Analysis deleted"),
        onError: () => toast.error("Failed to delete"),
      });
    },
    [deleteMutation],
  );

  const isPending = detMutation.isPending || mcMutation.isPending;
  const hasResult = state.mode === "deterministic" ? !!state.detResult : !!state.mcResult;

  // Build crosscheck items from both results if we have both
  const crossCheckItems: CrossCheckItem[] = [];
  if (state.detResult && state.mcResult) {
    const diff =
      Math.abs(state.detResult.hydrocarbon_in_place - state.mcResult.p50) /
      ((state.detResult.hydrocarbon_in_place + state.mcResult.p50) / 2) *
      100;
    crossCheckItems.push({
      method_a: "Deterministic",
      method_b: "Monte Carlo P50",
      value_a: state.detResult.hydrocarbon_in_place,
      value_b: state.mcResult.p50,
      difference_pct: diff,
      status: diff <= 20 ? "green" : diff <= 40 ? "yellow" : "red",
      message:
        diff <= 20
          ? "Deterministic and Monte Carlo P50 are in good agreement."
          : "Consider reviewing input distributions vs deterministic values.",
      implied_rf: null,
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr_280px]">
      {/* ── Left Panel ── */}
      <div className="space-y-3">
        {/* Mode Switcher */}
        <div className="flex gap-1 rounded-lg border p-1">
          <Button
            variant={state.mode === "deterministic" ? "default" : "ghost"}
            size="sm"
            className="flex-1 text-xs"
            onClick={() => store.setMode(wellId, "deterministic")}
          >
            <BarChart3 className="mr-1.5 h-3.5 w-3.5" />
            Deterministic
          </Button>
          <Button
            variant={state.mode === "probabilistic" ? "default" : "ghost"}
            size="sm"
            className="flex-1 text-xs"
            onClick={() => store.setMode(wellId, "probabilistic")}
          >
            <Dice5 className="mr-1.5 h-3.5 w-3.5" />
            Monte Carlo
          </Button>
        </div>

        {/* Input forms */}
        {state.mode === "deterministic" ? (
          <VolumetricInputForm
            inputs={state.detInputs}
            onChange={(v) => store.setDetInputs(wellId, v)}
          />
        ) : (
          <DistributionInputForm
            distributions={state.distributions}
            iterations={state.mcIterations}
            onChange={(d) => store.setDistributions(wellId, d)}
            onIterationsChange={(n) => store.setMcIterations(wellId, n)}
          />
        )}

        {/* Calculate button */}
        <Button
          className="w-full"
          onClick={
            state.mode === "deterministic"
              ? handleCalculateDet
              : handleCalculateMC
          }
          disabled={isPending}
        >
          {isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Play className="mr-2 h-4 w-4" />
          )}
          {state.mode === "deterministic"
            ? "Calculate OOIP/OGIP"
            : `Run Monte Carlo (${state.mcIterations.toLocaleString()})`}
        </Button>

        {/* Save */}
        {hasResult && (
          <Card>
            <CardContent className="space-y-2 pt-4">
              <Input
                placeholder="Analysis name..."
                value={state.studyName}
                onChange={(e) => store.setStudyName(wellId, e.target.value)}
                className="h-8 text-xs"
              />
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handleSave}
                disabled={saveMutation.isPending || !state.studyName.trim()}
              >
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Save Analysis
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Saved Analyses */}
        {savedAnalyses.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Saved Analyses</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {savedAnalyses.map((analysis) => (
                <div
                  key={analysis.id}
                  className="flex items-center justify-between rounded px-2 py-1.5 hover:bg-muted/50"
                >
                  <button
                    onClick={() => handleLoadAnalysis(analysis)}
                    className="flex-1 text-left text-xs"
                  >
                    <div className="font-medium">{analysis.name}</div>
                    <div className="flex gap-1.5 text-[10px] text-muted-foreground">
                      <Badge
                        variant="secondary"
                        className="h-4 px-1 text-[9px]"
                      >
                        {analysis.method}
                      </Badge>
                      {analysis.hip && (
                        <span>{(analysis.hip / 1e6).toFixed(1)}M</span>
                      )}
                      {analysis.p50 && (
                        <span>P50: {(analysis.p50 / 1e6).toFixed(1)}M</span>
                      )}
                    </div>
                  </button>
                  <button
                    onClick={() => handleDelete(analysis.id)}
                    className="ml-1 p-1 text-muted-foreground hover:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* ── Center Panel ── */}
      <div className="space-y-4">
        {state.mode === "deterministic" && state.detResult ? (
          <>
            <Card>
              <CardContent className="pt-4">
                <SensitivityTornado
                  sensitivity={state.detResult.sensitivity ?? []}
                  unit={state.detResult.unit}
                />
              </CardContent>
            </Card>
            {crossCheckItems.length > 0 && (
              <CrossCheckPanel comparisons={crossCheckItems} />
            )}
          </>
        ) : state.mode === "probabilistic" && state.mcResult ? (
          <>
            <Card>
              <CardContent className="pt-4">
                <div className="mb-2 flex gap-1">
                  {(
                    [
                      ["histogram", "Histogram"],
                      ["cdf", "CDF"],
                      ["convergence", "Convergence"],
                    ] as const
                  ).map(([key, label]) => (
                    <Button
                      key={key}
                      variant={state.chartMode === key ? "default" : "ghost"}
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => store.setChartMode(wellId, key)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
                <ProbabilityChart
                  result={state.mcResult}
                  mode={
                    state.chartMode === "tornado"
                      ? "histogram"
                      : (state.chartMode as "histogram" | "cdf" | "convergence")
                  }
                />
              </CardContent>
            </Card>
            {crossCheckItems.length > 0 && (
              <CrossCheckPanel comparisons={crossCheckItems} />
            )}
          </>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-24">
              <div className="rounded-full bg-muted p-4">
                <Play className="h-8 w-8 text-muted-foreground" />
              </div>
              <p className="mt-4 text-muted-foreground">
                {state.mode === "deterministic"
                  ? "Configure reservoir parameters and click Calculate"
                  : "Define parameter distributions and run Monte Carlo"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                OOIP/OGIP estimation with sensitivity analysis and cross-checks.
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* ── Right Panel ── */}
      <div>
        {state.mode === "deterministic" && state.detResult ? (
          <DeterministicResultCards result={state.detResult} />
        ) : state.mode === "probabilistic" && state.mcResult ? (
          <MonteCarloResultCards result={state.mcResult} />
        ) : (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              Results will appear after calculation.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
