"use client";

import { useState, useMemo } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { useWorkspaceStore } from "@/stores/workspace-store";
import { WellDraggableItem } from "./well-draggable-item";
import type { Well } from "@/types/well";

interface WellPanelProps {
  wells: Well[];
}

export function WellPanel({ wells }: WellPanelProps) {
  const {
    canvasWellIds,
    addWellToCanvas,
    removeWellFromCanvas,
    clearCanvas,
    wellPanelCollapsed,
  } = useWorkspaceStore();

  const [search, setSearch] = useState("");
  const [basinFilter, setBasinFilter] = useState("all");

  const basins = useMemo(() => {
    const set = new Set<string>();
    wells.forEach((w) => {
      if (w.basin) set.add(w.basin);
    });
    return Array.from(set).sort();
  }, [wells]);

  const filtered = useMemo(() => {
    let list = wells;
    if (basinFilter !== "all") {
      list = list.filter((w) => w.basin === basinFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (w) =>
          w.well_name.toLowerCase().includes(q) ||
          w.api_number?.toLowerCase().includes(q) ||
          w.basin?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [wells, basinFilter, search]);

  function handleToggle(wellId: string, wellName: string) {
    if (canvasWellIds.includes(wellId)) {
      removeWellFromCanvas(wellId);
    } else {
      addWellToCanvas(wellId, wellName);
    }
  }

  function addAll() {
    filtered.forEach((w) => addWellToCanvas(w.id, w.well_name));
  }

  if (wellPanelCollapsed) return null;

  return (
    <div className="flex w-[280px] shrink-0 flex-col border-r bg-background">
      {/* Header */}
      <div className="space-y-2 border-b px-3 py-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Wells
          </h3>
          <span className="text-[10px] tabular-nums text-muted-foreground">
            {canvasWellIds.length} of {wells.length} selected
          </span>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search wells..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-7 pl-7 text-xs"
          />
        </div>

        {/* Basin filter */}
        <Select value={basinFilter} onValueChange={setBasinFilter}>
          <SelectTrigger className="h-7 text-xs">
            <SelectValue placeholder="Filter by basin" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All basins</SelectItem>
            {basins.map((basin) => (
              <SelectItem key={basin} value={basin}>
                {basin}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Quick actions */}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 text-[10px]"
            onClick={addAll}
          >
            Add all
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 text-[10px]"
            onClick={clearCanvas}
          >
            Clear
          </Button>
        </div>
      </div>

      {/* Well list */}
      <ScrollArea className="flex-1">
        <div className="space-y-0.5 p-2">
          {filtered.length === 0 ? (
            <p className="px-2 py-8 text-center text-xs text-muted-foreground">
              No wells found
            </p>
          ) : (
            filtered.map((well) => (
              <WellDraggableItem
                key={well.id}
                well={well}
                isOnCanvas={canvasWellIds.includes(well.id)}
                onToggle={handleToggle}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
