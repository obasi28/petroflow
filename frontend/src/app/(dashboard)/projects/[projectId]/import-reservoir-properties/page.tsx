"use client";

import { useParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ReservoirImportWizard } from "@/components/projects/reservoir-import-wizard";

export default function ImportReservoirPropertiesPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const projectId = params.projectId as string;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Import Reservoir Properties
        </h1>
        <p className="text-muted-foreground">
          Upload a CSV or Excel file with rock and fluid properties
        </p>
      </div>
      <ReservoirImportWizard
        projectId={projectId}
        onComplete={() => {
          queryClient.invalidateQueries({ queryKey: ["projects", projectId] });
          router.push(`/projects/${projectId}`);
        }}
      />
    </div>
  );
}
