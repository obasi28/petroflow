"use client";

import { useProjects } from "@/hooks/use-projects";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { useWells } from "@/hooks/use-wells";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

export function ProjectRibbon() {
  const { activeProjectId, setActiveProject, clearCanvas, clearResults } =
    useWorkspaceStore();
  const { data: projectsData } = useProjects();
  const { data: wellsData } = useWells({ per_page: 200 });

  const projects = projectsData?.data || [];
  const wells = wellsData?.data || [];

  function handleSelect(projectId: string | null) {
    if (projectId === activeProjectId) return;
    setActiveProject(projectId);
    clearCanvas();
    clearResults();
  }

  function wellCountFor(projectId: string | null): number {
    if (!projectId) return wells.length;
    return wells.filter((w) => w.project_id === projectId).length;
  }

  return (
    <div className="flex h-10 shrink-0 items-center border-b bg-muted/30 px-2">
      <ScrollArea className="w-full">
        <div className="flex items-center gap-1">
          <button
            onClick={() => handleSelect(null)}
            className={cn(
              "relative flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              "hover:bg-muted/80",
              activeProjectId === null
                ? "text-foreground after:absolute after:bottom-0 after:left-2 after:right-2 after:h-0.5 after:rounded-full after:bg-primary"
                : "text-muted-foreground"
            )}
          >
            All Wells
            <span className="text-[10px] text-muted-foreground/70">
              {wellCountFor(null)}
            </span>
          </button>

          {projects.map((project) => (
            <button
              key={project.id}
              onClick={() => handleSelect(project.id)}
              className={cn(
                "relative flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap",
                "hover:bg-muted/80",
                activeProjectId === project.id
                  ? "text-foreground after:absolute after:bottom-0 after:left-2 after:right-2 after:h-0.5 after:rounded-full after:bg-primary"
                  : "text-muted-foreground"
              )}
            >
              {project.name}
              <span className="text-[10px] text-muted-foreground/70">
                {wellCountFor(project.id)}
              </span>
            </button>
          ))}
        </div>
        <ScrollBar orientation="horizontal" className="h-1" />
      </ScrollArea>
    </div>
  );
}
