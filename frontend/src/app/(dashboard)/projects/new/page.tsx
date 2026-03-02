"use client";

import { useRouter } from "next/navigation";
import { useCreateProject } from "@/hooks/use-projects";
import { ProjectForm, type ProjectFormData } from "@/components/projects/project-form";
import { toast } from "sonner";

export default function NewProjectPage() {
  const router = useRouter();
  const createProject = useCreateProject();

  const handleSubmit = (data: ProjectFormData) => {
    // Strip undefined values so they don't override defaults
    const payload = Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== undefined && v !== ""),
    );

    createProject.mutate(payload as ProjectFormData, {
      onSuccess: (response) => {
        if (response.status === "success" && response.data) {
          toast.success("Project created successfully");
          router.push(`/projects/${response.data.id}`);
        } else {
          toast.error(response.errors?.[0]?.message || "Failed to create project");
        }
      },
      onError: (err) =>
        toast.error(err instanceof Error ? err.message : "Failed to create project"),
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">New Project</h1>
        <p className="text-muted-foreground">
          Define your reservoir project with field and fluid properties
        </p>
      </div>
      <ProjectForm onSubmit={handleSubmit} isLoading={createProject.isPending} />
    </div>
  );
}
