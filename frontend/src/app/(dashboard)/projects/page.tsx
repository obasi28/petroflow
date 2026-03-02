"use client";

import Link from "next/link";
import { useProjects, useProjectSummaries } from "@/hooks/use-projects";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, FolderKanban } from "lucide-react";
import { formatDate } from "@/lib/utils";

export default function ProjectsPage() {
  const { data, isLoading } = useProjects();
  const { data: summariesData } = useProjectSummaries();

  const summaryMap = new Map(
    summariesData?.data?.map((s) => [s.project_id, s]) ?? [],
  );

  const projects = data?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="text-muted-foreground">
            Organize wells and analyses into projects
          </p>
        </div>

        <Button asChild>
          <Link href="/projects/new">
            <Plus className="mr-2 h-4 w-4" />
            New Project
          </Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <FolderKanban className="mb-4 h-12 w-12 text-muted-foreground/50" />
            <p className="text-muted-foreground">No projects yet.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Create a project to organize your wells and analyses.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => {
            const summary = summaryMap.get(project.id);
            return (
              <Link key={project.id} href={`/projects/${project.id}`}>
                <Card className="h-full transition-colors hover:border-primary/50">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{project.name}</CardTitle>
                    {project.description && (
                      <CardDescription className="line-clamp-2">
                        {project.description}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Created {formatDate(project.created_at)}</span>
                      <div className="flex gap-1.5">
                        {project.reservoir_type && (
                          <Badge variant="secondary" className="text-[10px] capitalize">
                            {project.reservoir_type.replace("_", " ")}
                          </Badge>
                        )}
                        <Badge variant="secondary" className="text-[10px]">
                          {summary?.well_count ?? 0} wells
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">
                          {summary?.dca_count ?? 0} DCA
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
