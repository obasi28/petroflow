"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

const emptyToUndefined = (value: unknown) => {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string" && value.trim() === "") return undefined;
  return value;
};

const optionalString = () => z.preprocess(emptyToUndefined, z.string().optional());
const optionalNumber = () =>
  z.preprocess(emptyToUndefined, z.coerce.number().optional());

export const projectFormSchema = z.object({
  // Basic Info
  name: z.string().min(1, "Project name is required").max(255),
  description: optionalString(),
  // Reservoir Classification
  reservoir_type: optionalString(),
  drive_mechanism: optionalString(),
  formation_name: optionalString(),
  area_acres: optionalNumber(),
  discovery_date: optionalString(),
  // Rock Properties
  porosity: optionalNumber(),
  permeability: optionalNumber(),
  net_pay: optionalNumber(),
  net_to_gross: optionalNumber(),
  rock_compressibility: optionalNumber(),
  // Fluid Properties
  initial_pressure: optionalNumber(),
  bubble_point_pressure: optionalNumber(),
  reservoir_temp: optionalNumber(),
  oil_gravity_api: optionalNumber(),
  gas_gravity: optionalNumber(),
  water_salinity: optionalNumber(),
  initial_water_saturation: optionalNumber(),
  oil_fvf: optionalNumber(),
  solution_gor: optionalNumber(),
  oil_viscosity: optionalNumber(),
  water_viscosity: optionalNumber(),
  // Volumetric Estimates
  ooip_mmstb: optionalNumber(),
  ogip_bcf: optionalNumber(),
});

export type ProjectFormData = z.infer<typeof projectFormSchema>;

interface ProjectFormProps {
  onSubmit: (data: ProjectFormData) => void;
  isLoading?: boolean;
  defaultValues?: Partial<ProjectFormData>;
  mode?: "create" | "edit";
}

export function ProjectForm({
  onSubmit,
  isLoading,
  defaultValues,
  mode = "create",
}: ProjectFormProps) {
  const router = useRouter();
  const toInputValue = (value: string | number | undefined | null) => value ?? "";

  const form = useForm<ProjectFormData>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      name: "",
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Project Information</CardTitle>
            <CardDescription>Name your project and provide a description</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Project Name *</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Midland Basin Field Development"
                      {...field}
                      value={toInputValue(field.value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Brief description of the project scope"
                      {...field}
                      value={toInputValue(field.value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Reservoir Classification */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Reservoir Classification</CardTitle>
            <CardDescription>Define the reservoir type and recovery mechanism</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <FormField
              control={form.control}
              name="reservoir_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reservoir Type</FormLabel>
                  <Select
                    value={field.value || "none"}
                    onValueChange={(v) => field.onChange(v === "none" ? undefined : v)}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">Not specified</SelectItem>
                      <SelectItem value="sandstone">Sandstone</SelectItem>
                      <SelectItem value="carbonate">Carbonate</SelectItem>
                      <SelectItem value="shale">Shale</SelectItem>
                      <SelectItem value="tight_sand">Tight Sand</SelectItem>
                      <SelectItem value="coalbed">Coalbed</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="drive_mechanism"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Drive Mechanism</FormLabel>
                  <Select
                    value={field.value || "none"}
                    onValueChange={(v) => field.onChange(v === "none" ? undefined : v)}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select drive" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">Not specified</SelectItem>
                      <SelectItem value="solution_gas">Solution Gas Drive</SelectItem>
                      <SelectItem value="water_drive">Water Drive</SelectItem>
                      <SelectItem value="gas_cap">Gas Cap Drive</SelectItem>
                      <SelectItem value="combination">Combination</SelectItem>
                      <SelectItem value="gravity_drainage">Gravity Drainage</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="formation_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Formation</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Wolfcamp A"
                      {...field}
                      value={toInputValue(field.value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="area_acres"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Field Area (acres)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="any"
                      placeholder="640"
                      {...field}
                      value={toInputValue(field.value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="discovery_date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Discovery Date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} value={toInputValue(field.value)} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Rock Properties */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Rock Properties</CardTitle>
            <CardDescription>Average reservoir rock characteristics</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <FormField control={form.control} name="porosity" render={({ field }) => (
              <FormItem>
                <FormLabel>Porosity (fraction)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.001" placeholder="0.08" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="permeability" render={({ field }) => (
              <FormItem>
                <FormLabel>Permeability (mD)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" placeholder="0.005" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="net_pay" render={({ field }) => (
              <FormItem>
                <FormLabel>Net Pay (ft)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" placeholder="150" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="net_to_gross" render={({ field }) => (
              <FormItem>
                <FormLabel>Net-to-Gross (fraction)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" placeholder="0.75" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="rock_compressibility" render={({ field }) => (
              <FormItem>
                <FormLabel>Rock Compressibility (1/psi)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" placeholder="3.5e-6" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
          </CardContent>
        </Card>

        {/* Fluid Properties */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Fluid Properties</CardTitle>
            <CardDescription>Initial reservoir fluid conditions</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <FormField control={form.control} name="initial_pressure" render={({ field }) => (
              <FormItem>
                <FormLabel>Initial Pressure (psi)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" placeholder="4850" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="bubble_point_pressure" render={({ field }) => (
              <FormItem>
                <FormLabel>Bubble Point (psi)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" placeholder="2850" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="reservoir_temp" render={({ field }) => (
              <FormItem>
                <FormLabel>Reservoir Temp (&#176;F)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" placeholder="185" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="oil_gravity_api" render={({ field }) => (
              <FormItem>
                <FormLabel>Oil Gravity (&#176;API)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.1" placeholder="38.5" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="gas_gravity" render={({ field }) => (
              <FormItem>
                <FormLabel>Gas Gravity (SG)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.001" placeholder="0.72" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="initial_water_saturation" render={({ field }) => (
              <FormItem>
                <FormLabel>Water Saturation (Swi)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" placeholder="0.30" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="oil_fvf" render={({ field }) => (
              <FormItem>
                <FormLabel>Oil FVF, Bo (rb/stb)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.001" placeholder="1.35" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="solution_gor" render={({ field }) => (
              <FormItem>
                <FormLabel>Solution GOR, Rs (scf/stb)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" placeholder="680" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="oil_viscosity" render={({ field }) => (
              <FormItem>
                <FormLabel>Oil Viscosity (cp)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" placeholder="0.85" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="water_salinity" render={({ field }) => (
              <FormItem>
                <FormLabel>Water Salinity (ppm)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" placeholder="120000" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="water_viscosity" render={({ field }) => (
              <FormItem>
                <FormLabel>Water Viscosity (cp)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" placeholder="0.35" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
          </CardContent>
        </Card>

        {/* Volumetric Estimates */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Volumetric Estimates</CardTitle>
            <CardDescription>Original hydrocarbons in place</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <FormField control={form.control} name="ooip_mmstb" render={({ field }) => (
              <FormItem>
                <FormLabel>OOIP (MMSTB)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" placeholder="45.2" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="ogip_bcf" render={({ field }) => (
              <FormItem>
                <FormLabel>OGIP (Bcf)</FormLabel>
                <FormControl>
                  <Input type="number" step="any" placeholder="85.0" {...field} value={toInputValue(field.value)} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
          </CardContent>
        </Card>

        <Separator />

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {mode === "edit" ? "Update Project" : "Create Project"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
