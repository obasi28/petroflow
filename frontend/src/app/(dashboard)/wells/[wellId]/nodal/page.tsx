"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import {
  useAnalyzeNodal,
  useNodalAnalyses,
  useSaveNodalAnalysis,
  useDeleteNodalAnalysis,
} from "@/hooks/use-nodal";
import { useNodalStore } from "@/stores/nodal-store";
import { NodalIPRForm } from "@/components/nodal/nodal-ipr-form";
import { NodalVLPForm } from "@/components/nodal/nodal-vlp-form";
import { NodalChart } from "@/components/nodal/nodal-chart";
import { NodalResultsPanel } from "@/components/nodal/nodal-results-panel";
import { NodalSensitivityConfig } from "@/components/nodal/nodal-sensitivity-config";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Loader2, Play, Save, Trash2 } from "lucide-react";
import type { NodalAnalysis, NodalAnalyzeRequest } from "@/types/nodal";
import type { NodalChartView } from "@/stores/nodal-store";

export default function NodalPage() {
  const params = useParams();
  const wellId = params.wellId as string;

  const store = useNodalStore();
  const state = store.getWellState(wellId);

  const analyzeMutation = useAnalyzeNodal(wellId);
  const saveMutation = useSaveNodalAnalysis(wellId);
  const deleteMutation = useDeleteNodalAnalysis(wellId);
  const { data: savedData } = useNodalAnalyses(wellId);
  const savedAnalyses: NodalAnalysis[] = savedData?.data ?? [];

  // Auto-load most recent saved analysis
  useEffect(() => {
    if (!state.autoLoaded && savedAnalyses.length > 0 && !state.result) {
      store.setAutoLoaded(wellId);
      const latest = savedAnalyses[0];
      if (latest.results && typeof latest.results === "object") {
        store.setResult(wellId, latest.results as never);
      }
      if (latest.inputs && typeof latest.inputs === "object") {
        const inp = latest.inputs as Record<string, unknown>;
        if (inp.ipr) store.setIPRInputs(wellId, inp.ipr as never);
        if (inp.vlp) store.setVLPInputs(wellId, inp.vlp as never);
      }
      store.setStudyName(wellId, latest.name);
    }
  }, [savedAnalyses, state.autoLoaded, state.result, wellId, store]);

  const handleCalculate = () => {
    // Filter out sensitivity params with no values (user may not have blurred)
    const validParams = state.sensitivityParams.filter((sp) => sp.values.length >= 2);
    const req: NodalAnalyzeRequest = {
      ipr: state.iprInputs,
      vlp: state.vlpInputs,
      run_sensitivity: state.runSensitivity && validParams.length > 0,
      sensitivity_params: state.runSensitivity && validParams.length > 0
        ? validParams
        : null,
    };

    analyzeMutation.mutate(req, {
      onSuccess: (res) => {
        const data = res?.data;
        if (data) {
          store.setResult(wellId, data);
          toast.success("Nodal analysis complete");
        }
      },
      onError: (err) => {
        toast.error(`Analysis failed: ${(err as Error).message}`);
      },
    });
  };

  const handleSave = () => {
    if (!state.studyName.trim()) {
      toast.error("Enter a study name");
      return;
    }
    if (!state.result) {
      toast.error("Run analysis first");
      return;
    }

    const op = state.result.operating_point;
    saveMutation.mutate(
      {
        name: state.studyName,
        ipr_model: state.iprInputs.model,
        inputs: { ipr: state.iprInputs, vlp: state.vlpInputs },
        results: state.result as unknown as Record<string, unknown>,
        q_op: op.found ? op.q : null,
        pwf_op: op.found ? op.pwf : null,
        aof: state.result.aof,
        j_index: state.result.j,
      },
      {
        onSuccess: () => toast.success("Analysis saved"),
        onError: (err) => toast.error(`Save failed: ${(err as Error).message}`),
      },
    );
  };

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => toast.success("Deleted"),
    });
  };

  const handleLoad = (analysis: NodalAnalysis) => {
    if (analysis.results && typeof analysis.results === "object") {
      store.setResult(wellId, analysis.results as never);
    }
    if (analysis.inputs && typeof analysis.inputs === "object") {
      const inp = analysis.inputs as Record<string, unknown>;
      if (inp.ipr) store.setIPRInputs(wellId, inp.ipr as never);
      if (inp.vlp) store.setVLPInputs(wellId, inp.vlp as never);
    }
    store.setStudyName(wellId, analysis.name);
    toast.success(`Loaded: ${analysis.name}`);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr_280px]">
      {/* ── Left Panel: Inputs ── */}
      <div className="space-y-3 overflow-y-auto max-h-[calc(100vh-200px)]">
        <NodalIPRForm
          inputs={state.iprInputs}
          onChange={(v) => store.setIPRInputs(wellId, v)}
        />
        <NodalVLPForm
          inputs={state.vlpInputs}
          onChange={(v) => store.setVLPInputs(wellId, v)}
        />
        <NodalSensitivityConfig
          enabled={state.runSensitivity}
          onEnabledChange={(v) => store.setRunSensitivity(wellId, v)}
          params={state.sensitivityParams}
          onParamsChange={(v) => store.setSensitivityParams(wellId, v)}
        />

        {/* Calculate button */}
        <Button
          onClick={handleCalculate}
          disabled={analyzeMutation.isPending}
          className="w-full"
        >
          {analyzeMutation.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Play className="mr-2 h-4 w-4" />
          )}
          Calculate
        </Button>

        {/* Save section */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Save Analysis</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Input
              placeholder="Study name"
              value={state.studyName}
              onChange={(e) => store.setStudyName(wellId, e.target.value)}
              className="h-8 text-xs"
            />
            <Button
              onClick={handleSave}
              disabled={saveMutation.isPending || !state.result}
              variant="outline"
              size="sm"
              className="w-full"
            >
              <Save className="mr-2 h-3 w-3" />
              {saveMutation.isPending ? "Saving..." : "Save"}
            </Button>
          </CardContent>
        </Card>

        {/* Saved analyses */}
        {savedAnalyses.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Saved ({savedAnalyses.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {savedAnalyses.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between text-xs py-1 border-b last:border-0"
                >
                  <button
                    className="text-left hover:underline truncate flex-1"
                    onClick={() => handleLoad(a)}
                  >
                    <span className="font-medium">{a.name}</span>
                    <span className="text-muted-foreground ml-1 capitalize">({a.ipr_model})</span>
                  </button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(a.id)}
                    className="h-6 w-6 p-0 ml-1"
                  >
                    <Trash2 className="h-3 w-3 text-muted-foreground" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* ── Center: Chart ── */}
      <div className="space-y-2">
        <Tabs
          value={state.chartView}
          onValueChange={(v) => store.setChartView(wellId, v as NodalChartView)}
        >
          <TabsList className="h-8">
            <TabsTrigger value="nodal" className="text-xs h-7">
              Nodal
            </TabsTrigger>
            <TabsTrigger value="ipr_only" className="text-xs h-7">
              IPR Only
            </TabsTrigger>
            <TabsTrigger
              value="sensitivity"
              className="text-xs h-7"
              disabled={!state.result?.sensitivities}
            >
              Sensitivity
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="h-[500px] rounded-md border">
          <NodalChart result={state.result} chartView={state.chartView} />
        </div>
      </div>

      {/* ── Right Panel: Results ── */}
      <div>
        <NodalResultsPanel result={state.result} />
      </div>
    </div>
  );
}
