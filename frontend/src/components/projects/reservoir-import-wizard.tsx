"use client";

import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Upload,
  FileSpreadsheet,
  ArrowRight,
  ArrowLeft,
  Loader2,
  CheckCircle,
  Download,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { toast } from "sonner";

type Step = "upload" | "mapping" | "preview" | "results";

const EXPECTED_PROPERTIES = [
  { key: "reservoir_type", label: "Reservoir Type", description: "sandstone, carbonate, shale, etc." },
  { key: "drive_mechanism", label: "Drive Mechanism", description: "water_drive, gas_cap, solution_gas, etc." },
  { key: "formation_name", label: "Formation Name", description: "Target formation or zone" },
  { key: "area_acres", label: "Field Area (acres)", description: "Reservoir areal extent" },
  { key: "porosity", label: "Porosity (fraction)", description: "Average reservoir porosity" },
  { key: "permeability", label: "Permeability (mD)", description: "Average reservoir permeability" },
  { key: "net_pay", label: "Net Pay (ft)", description: "Net reservoir thickness" },
  { key: "net_to_gross", label: "Net-to-Gross (fraction)", description: "Net pay / gross thickness" },
  { key: "rock_compressibility", label: "Rock Compressibility (1/psi)", description: "Formation compressibility" },
  { key: "initial_pressure", label: "Initial Pressure (psi)", description: "Original reservoir pressure" },
  { key: "bubble_point_pressure", label: "Bubble Point (psi)", description: "Saturation pressure" },
  { key: "reservoir_temp", label: "Reservoir Temp (F)", description: "Formation temperature" },
  { key: "oil_gravity_api", label: "Oil Gravity (API)", description: "Stock-tank oil gravity" },
  { key: "gas_gravity", label: "Gas Gravity (SG)", description: "Specific gravity vs air" },
  { key: "water_salinity", label: "Water Salinity (ppm)", description: "Formation water TDS" },
  { key: "initial_water_saturation", label: "Water Saturation (Swi)", description: "Initial water saturation" },
  { key: "oil_fvf", label: "Oil FVF, Bo (rb/stb)", description: "Formation volume factor" },
  { key: "solution_gor", label: "Solution GOR, Rs (scf/stb)", description: "Dissolved gas ratio" },
  { key: "oil_viscosity", label: "Oil Viscosity (cp)", description: "At reservoir conditions" },
  { key: "water_viscosity", label: "Water Viscosity (cp)", description: "At reservoir conditions" },
  { key: "ooip_mmstb", label: "OOIP (MMSTB)", description: "Original oil in place" },
  { key: "ogip_bcf", label: "OGIP (Bcf)", description: "Original gas in place" },
];

interface ReservoirImportWizardProps {
  projectId: string;
  onComplete: () => void;
}

interface ImportResult {
  project_name: string;
  properties_updated: number;
  fields: string[];
  errors: string[];
}

export function ReservoirImportWizard({ projectId, onComplete }: ReservoirImportWizardProps) {
  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [preview, setPreview] = useState<Array<Array<string | number | null>>>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const parseFilePreview = useCallback(async (selectedFile: File) => {
    setIsParsing(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("project_id", projectId);

      const response = await api.upload<{
        columns: string[];
        preview: Array<Array<string | number | null>>;
        suggested_mapping: Record<string, string>;
      }>("/imports/reservoir-properties/upload", formData);

      if (response.status === "success" && response.data) {
        setHeaders(response.data.columns);
        setPreview(response.data.preview);
        setMapping(response.data.suggested_mapping || {});
        setStep("mapping");
      } else {
        toast.error(response.errors?.[0]?.message || "Failed to parse file");
      }
    } catch {
      toast.error("Failed to parse file");
    } finally {
      setIsParsing(false);
    }
  }, [projectId]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const selectedFile = acceptedFiles[0];
    if (selectedFile) {
      setFile(selectedFile);
      parseFilePreview(selectedFile);
    }
  }, [parseFilePreview]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "text/csv": [".csv"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
      "application/vnd.ms-excel": [".xls"],
    },
    maxFiles: 1,
  });

  const handleImport = async () => {
    if (!file) return;
    setIsImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("project_id", projectId);
      formData.append("execute", "true");
      formData.append("column_mapping", JSON.stringify(mapping));

      const response = await api.upload<ImportResult>(
        "/imports/reservoir-properties/upload",
        formData,
      );

      if (response.status === "success" && response.data) {
        setImportResult(response.data);
        setStep("results");
        toast.success(`${response.data.properties_updated} properties imported`);
      } else {
        toast.error(response.errors?.[0]?.message || "Import failed");
      }
    } catch {
      toast.error("Import failed");
    } finally {
      setIsImporting(false);
    }
  };

  const mappedCount = Object.values(mapping).filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* Step indicator */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className={step === "upload" ? "text-primary font-medium" : ""}>1. Upload</span>
        <ArrowRight className="h-3 w-3" />
        <span className={step === "mapping" ? "text-primary font-medium" : ""}>2. Map Columns</span>
        <ArrowRight className="h-3 w-3" />
        <span className={step === "preview" ? "text-primary font-medium" : ""}>3. Preview</span>
        <ArrowRight className="h-3 w-3" />
        <span className={step === "results" ? "text-primary font-medium" : ""}>4. Results</span>
      </div>

      {/* Upload Step */}
      {step === "upload" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upload Reservoir Properties</CardTitle>
          </CardHeader>
          <CardContent>
            <div
              {...getRootProps()}
              className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 transition-colors cursor-pointer ${
                isDragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
              }`}
            >
              <input {...getInputProps()} />
              {isParsing ? (
                <Loader2 className="mb-3 h-10 w-10 animate-spin text-muted-foreground" />
              ) : (
                <Upload className="mb-3 h-10 w-10 text-muted-foreground" />
              )}
              <p className="text-sm text-muted-foreground">
                {isParsing ? "Parsing file..." : "Drop a CSV or Excel file here, or click to browse"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                One row with property columns (porosity, permeability, Pi, Pb, etc.)
              </p>
            </div>
            <div className="mt-4">
              <a
                href="/templates/reservoir-properties-template.csv"
                className="inline-flex items-center text-xs text-primary hover:underline"
              >
                <Download className="mr-1 h-3 w-3" />
                Download template CSV
              </a>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Mapping Step */}
      {step === "mapping" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Map Columns ({mappedCount} of {EXPECTED_PROPERTIES.length} mapped)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-[500px] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs w-1/3">Property</TableHead>
                    <TableHead className="text-xs w-1/3">File Column</TableHead>
                    <TableHead className="text-xs w-1/3">Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {EXPECTED_PROPERTIES.map((prop) => (
                    <TableRow key={prop.key}>
                      <TableCell className="text-xs font-medium">{prop.label}</TableCell>
                      <TableCell>
                        <Select
                          value={mapping[prop.key] || "unmapped"}
                          onValueChange={(v) =>
                            setMapping((prev) => ({
                              ...prev,
                              [prop.key]: v === "unmapped" ? "" : v,
                            }))
                          }
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="Select column" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unmapped" className="text-xs">-- Skip --</SelectItem>
                            {headers.map((col) => (
                              <SelectItem key={col} value={col} className="text-xs">
                                {col}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{prop.description}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="mt-4 flex justify-between">
              <Button variant="outline" size="sm" onClick={() => setStep("upload")}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
              <Button
                size="sm"
                onClick={() => setStep("preview")}
                disabled={mappedCount === 0}
              >
                Preview
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Preview Step */}
      {step === "preview" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Preview Import</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-4 grid gap-3 md:grid-cols-3">
              <div className="rounded border px-3 py-2">
                <p className="text-xs text-muted-foreground">File</p>
                <p className="text-sm font-medium flex items-center gap-1.5">
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  {file?.name}
                </p>
              </div>
              <div className="rounded border px-3 py-2">
                <p className="text-xs text-muted-foreground">Properties Mapped</p>
                <p className="text-sm font-mono font-semibold">{mappedCount}</p>
              </div>
              <div className="rounded border px-3 py-2">
                <p className="text-xs text-muted-foreground">File Columns</p>
                <p className="text-sm font-mono font-semibold">{headers.length}</p>
              </div>
            </div>

            {preview.length > 0 && (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {headers.map((h) => (
                        <TableHead key={h} className="text-xs whitespace-nowrap">{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.slice(0, 3).map((row, i) => (
                      <TableRow key={i}>
                        {row.map((cell, j) => (
                          <TableCell key={j} className="text-xs whitespace-nowrap">
                            {cell != null ? String(cell) : ""}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="mt-4 flex justify-between">
              <Button variant="outline" size="sm" onClick={() => setStep("mapping")}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
              <Button size="sm" onClick={handleImport} disabled={isImporting}>
                {isImporting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Importing...
                  </>
                ) : (
                  "Import Properties"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results Step */}
      {step === "results" && importResult && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              Import Complete
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-4 grid gap-3 md:grid-cols-2">
              <div className="rounded border px-3 py-2">
                <p className="text-xs text-muted-foreground">Properties Updated</p>
                <p className="text-2xl font-mono font-semibold text-primary">
                  {importResult.properties_updated}
                </p>
              </div>
              <div className="rounded border px-3 py-2">
                <p className="text-xs text-muted-foreground">Fields</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {importResult.fields.map((f) => (
                    <span key={f} className="inline-block rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                      {f.replace(/_/g, " ")}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {importResult.errors.length > 0 && (
              <div className="mb-4 rounded border border-yellow-500/30 bg-yellow-500/5 p-3">
                <p className="text-xs font-medium text-yellow-600 mb-1">Warnings</p>
                {importResult.errors.map((err, i) => (
                  <p key={i} className="text-xs text-muted-foreground">{err}</p>
                ))}
              </div>
            )}

            <Button size="sm" onClick={onComplete}>
              Done
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
