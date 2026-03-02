"use client";

import { useParams, useRouter } from "next/navigation";
import { useProject, useUpdateProject } from "@/hooks/use-projects";
import { ProjectForm, type ProjectFormData } from "@/components/projects/project-form";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

export default function EditProjectPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.projectId as string;

  const { data: projectData, isLoading } = useProject(projectId);
  const updateProject = useUpdateProject(projectId);

  const project = projectData?.data;

  const handleSubmit = (data: ProjectFormData) => {
    const payload = Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== undefined),
    );

    updateProject.mutate(payload, {
      onSuccess: (response) => {
        if (response.status === "success") {
          toast.success("Project updated");
          router.push(`/projects/${projectId}`);
        } else {
          toast.error(response.errors?.[0]?.message || "Failed to update project");
        }
      },
      onError: (err) =>
        toast.error(err instanceof Error ? err.message : "Failed to update project"),
    });
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <p className="text-muted-foreground">Project not found</p>
      </div>
    );
  }

  // Map project data to form defaults
  const defaults: Partial<ProjectFormData> = {
    name: project.name,
    description: project.description ?? undefined,
    reservoir_type: project.reservoir_type ?? undefined,
    drive_mechanism: project.drive_mechanism ?? undefined,
    formation_name: project.formation_name ?? undefined,
    area_acres: project.area_acres ?? undefined,
    discovery_date: project.discovery_date ?? undefined,
    porosity: project.porosity ?? undefined,
    permeability: project.permeability ?? undefined,
    net_pay: project.net_pay ?? undefined,
    net_to_gross: project.net_to_gross ?? undefined,
    rock_compressibility: project.rock_compressibility ?? undefined,
    initial_pressure: project.initial_pressure ?? undefined,
    bubble_point_pressure: project.bubble_point_pressure ?? undefined,
    reservoir_temp: project.reservoir_temp ?? undefined,
    oil_gravity_api: project.oil_gravity_api ?? undefined,
    gas_gravity: project.gas_gravity ?? undefined,
    water_salinity: project.water_salinity ?? undefined,
    initial_water_saturation: project.initial_water_saturation ?? undefined,
    oil_fvf: project.oil_fvf ?? undefined,
    solution_gor: project.solution_gor ?? undefined,
    oil_viscosity: project.oil_viscosity ?? undefined,
    water_viscosity: project.water_viscosity ?? undefined,
    ooip_mmstb: project.ooip_mmstb ?? undefined,
    ogip_bcf: project.ogip_bcf ?? undefined,
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Edit Project</h1>
        <p className="text-muted-foreground">
          Update reservoir and field properties for {project.name}
        </p>
      </div>
      <ProjectForm
        onSubmit={handleSubmit}
        isLoading={updateProject.isPending}
        defaultValues={defaults}
        mode="edit"
      />
    </div>
  );
}
