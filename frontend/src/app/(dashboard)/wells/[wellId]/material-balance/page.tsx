"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  useCalculateMB,
  useMBAnalyses,
  useSaveMBAnalysis,
  useDeleteMBAnalysis,
} from "@/hooks/use-material-balance";
import { useWell } from "@/hooks/use-wells";
import { useProject } from "@/hooks/use-projects";
import { useMBStore } from "@/stores/material-balance-store";
import { MaterialBalanceInputForm } from "@/components/material-balance/material-balance-input-form";
import { MaterialBalanceChart } from "@/components/material-balance/material-balance-chart";
import { DriveMechanismPanel } from "@/components/material-balance/drive-mechanism-panel";
import { AquiferConfigPanel } from "@/components/material-balance/aquifer-config-panel";
import { AquiferChart } from "@/components/material-balance/aquifer-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Play, Save, Trash2 } from "lucide-react";
import type {
  MaterialBalanceCalculateRequest,
  MaterialBalanceCalculateResponse,
  MaterialBalanceAnalysis,
} from "@/types/material-balance";

export default function MaterialBalancePage() {
  const params = useParams();
  const wellId = params.wellId as string;

  // Zustand store — state persists across tab switches within the same well
  const store = useMBStore();
  const { inputs, result, chartMode, analysisName, autoLoaded, projectPopulated, aquiferConfig } =
    store.getWellState(wellId);

  // Fetch well → project → reservoir properties for auto-fill
  const { data: wellData } = useWell(wellId);
  const well = wellData?.data;
  const projectId = well?.project_id || "";
  const { data: projectData } = useProject(projectId);
  const project = projectData?.data;
  const [projectAutoFilled, setProjectAutoFilled] = useState(false);

  const calculateMutation = useCalculateMB();
  const saveMutation = useSaveMBAnalysis(wellId);
  const deleteMutation = useDeleteMBAnalysis(wellId);
  const { data: analysesData } = useMBAnalyses(wellId);
  const savedAnalyses = analysesData?.data || [];

  // Auto-load most recent saved analysis (only once per well)
  useEffect(() => {
    if (!autoLoaded && savedAnalyses.length > 0 && !result) {
      store.setAutoLoaded(wellId);
      const latest = savedAnalyses[0];
      const savedInputs = latest.inputs as unknown as MaterialBalanceCalculateRequest;
      if (savedInputs.pressure_history) {
        store.setInputs(wellId, savedInputs);
      }
      const savedResults = latest.results as unknown as MaterialBalanceCalculateResponse;
      if (savedResults.ooip !== undefined) {
        store.setResult(wellId, savedResults);
      }
    }
  }, [savedAnalyses, result, autoLoaded, wellId, store]);

  // Auto-populate reservoir parameters from project properties (once per well)
  useEffect(() => {
    if (!project || projectPopulated || projectAutoFilled || autoLoaded) return;

    const pi = project.initial_pressure;
    const boi = project.oil_fvf;
    const rsi = project.solution_gor;
    const swi = project.initial_water_saturation;
    const cf = project.rock_compressibility;

    // Only auto-fill if the project has at least initial pressure set
    if (!pi) return;

    store.setInputs(wellId, {
      ...inputs,
      initial_pressure: pi,
      ...(boi != null && { boi }),
      ...(rsi != null && { rsi }),
      ...(swi != null && { swi }),
      ...(cf != null && { cf }),
    });
    store.setProjectPopulated(wellId);
    setProjectAutoFilled(true);
    toast.success("Reservoir parameters loaded from project properties");
  }, [project, projectPopulated, projectAutoFilled, autoLoaded, wellId, inputs, store]);

  const handleCalculate = useCallback(() => {
    // Merge aquifer config into inputs before sending
    const payload: MaterialBalanceCalculateRequest = {
      ...inputs,
      aquifer: aquiferConfig.model !== "none" ? aquiferConfig : null,
    };

    calculateMutation.mutate(
      { wellId, payload },
      {
        onSuccess: (response) => {
          if (response.data) {
            store.setResult(wellId, response.data);
            const ooip = response.data.ooip;
            const aqLabel = response.data.aquifer_model
              ? ` + ${response.data.aquifer_model} aquifer`
              : "";
            toast.success(
              ooip
                ? `OOIP = ${ooip.toLocaleString()} STB (${response.data.drive_mechanism}${aqLabel})`
                : "Material balance calculation complete",
            );
          } else if (response.errors) {
            toast.error(response.errors[0]?.message || "Calculation returned no results");
          }
        },
        onError: (err) => toast.error(err instanceof Error ? err.message : "Material balance calculation failed"),
      },
    );
  }, [wellId, inputs, aquiferConfig, calculateMutation, store]);

  const handleSave = useCallback(() => {
    if (!result || !analysisName.trim()) {
      toast.error("Enter an analysis name and calculate first");
      return;
    }
    saveMutation.mutate(
      {
        name: analysisName.trim(),
        method: inputs.method,
        inputs: { ...inputs, aquifer: aquiferConfig.model !== "none" ? aquiferConfig : null } as unknown as Record<string, unknown>,
        results: result as unknown as Record<string, unknown>,
        ooip: result.ooip,
        gas_cap_ratio: result.gas_cap_ratio,
        drive_mechanism: result.drive_mechanism,
      },
      {
        onSuccess: () => {
          toast.success("Analysis saved");
          store.setAnalysisName(wellId, "");
        },
        onError: () => toast.error("Failed to save analysis"),
      },
    );
  }, [result, analysisName, inputs, aquiferConfig, saveMutation, wellId, store]);

  const handleLoadAnalysis = useCallback(
    (analysis: MaterialBalanceAnalysis) => {
      const savedInputs =
        analysis.inputs as unknown as MaterialBalanceCalculateRequest;
      if (savedInputs.pressure_history) {
        store.setInputs(wellId, savedInputs);
      }
      const savedResults =
        analysis.results as unknown as MaterialBalanceCalculateResponse;
      if (savedResults.ooip !== undefined) {
        store.setResult(wellId, savedResults);
      }
      toast.success(`Loaded: ${analysis.name}`);
    },
    [wellId, store],
  );

  const handleDeleteAnalysis = useCallback(
    (analysisId: string) => {
      deleteMutation.mutate(analysisId, {
        onSuccess: () => toast.success("Analysis deleted"),
        onError: () => toast.error("Failed to delete analysis"),
      });
    },
    [deleteMutation],
  );

  const hasAquiferData = !!result?.plot_data?.aquifer;

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr_260px]">
      {/* Left Panel: Inputs */}
      <div className="space-y-3">
        <MaterialBalanceInputForm inputs={inputs} onChange={(v) => store.setInputs(wellId, v)} wellId={wellId} projectPopulated={projectPopulated} />

        {/* Aquifer model config */}
        <AquiferConfigPanel
          config={aquiferConfig}
          onChange={(c) => store.setAquiferConfig(wellId, c)}
        />

        <Button
          className="w-full"
          onClick={handleCalculate}
          disabled={calculateMutation.isPending}
        >
          {calculateMutation.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Play className="mr-2 h-4 w-4" />
          )}
          Calculate MB
        </Button>

        {/* Save Analysis */}
        {result && (
          <Card>
            <CardContent className="space-y-2 pt-4">
              <Input
                placeholder="Analysis name..."
                value={analysisName}
                onChange={(e) => store.setAnalysisName(wellId, e.target.value)}
                className="h-8 text-xs"
              />
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handleSave}
                disabled={saveMutation.isPending || !analysisName.trim()}
              >
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Save Analysis
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Saved Analyses List */}
        {savedAnalyses.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Saved Analyses</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {savedAnalyses.map((analysis) => (
                <div
                  key={analysis.id}
                  className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs hover:bg-muted/50"
                >
                  <button
                    className="flex-1 text-left"
                    onClick={() => handleLoadAnalysis(analysis)}
                  >
                    <div className="font-medium">{analysis.name}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {analysis.method} {analysis.ooip ? `-- OOIP: ${analysis.ooip.toLocaleString()}` : ""}
                    </div>
                  </button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 ml-1"
                    onClick={() => handleDeleteAnalysis(analysis.id)}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Center Panel: Charts */}
      <div className="space-y-4">
        {result ? (
          <>
            <Card>
              <CardContent className="pt-4">
                <div className="mb-2 flex gap-1">
                  {(
                    [
                      ["f_vs_et", "F vs Et"],
                      ["campbell", "Campbell Plot"],
                      ...(hasAquiferData
                        ? ([["aquifer", "Water Influx"]] as const)
                        : []),
                    ] as const
                  ).map(([key, label]) => (
                    <Button
                      key={key}
                      variant={chartMode === key ? "default" : "ghost"}
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => store.setChartMode(wellId, key as typeof chartMode)}
                    >
                      {label}
                    </Button>
                  ))}
                  {result.aquifer_model && (
                    <Badge variant="secondary" className="ml-auto h-6 text-[10px]">
                      {result.aquifer_model}
                    </Badge>
                  )}
                </div>
                {chartMode === "aquifer" && hasAquiferData ? (
                  <AquiferChart data={result.plot_data.aquifer!} />
                ) : (
                  <MaterialBalanceChart
                    result={result}
                    mode={chartMode === "aquifer" ? "f_vs_et" : chartMode}
                  />
                )}
              </CardContent>
            </Card>
          </>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-24">
              <div className="rounded-full bg-muted p-4">
                <Play className="h-8 w-8 text-muted-foreground" />
              </div>
              <p className="mt-4 text-muted-foreground">
                Configure reservoir parameters and click Calculate MB
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Havlena-Odeh F vs Et plot, Campbell diagnostic, OOIP
                estimation, and drive mechanism analysis will be computed.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Optionally select an aquifer model (Fetkovich, Carter-Tracy, or VEH)
                for explicit water influx calculation.
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right Panel: Results */}
      <div>
        {result ? (
          <DriveMechanismPanel result={result} />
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
