"use client";

import { useDraggable } from "@dnd-kit/core";
import { GripVertical, Plus, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Well } from "@/types/well";

interface WellDraggableItemProps {
  well: Well;
  isOnCanvas: boolean;
  onToggle: (wellId: string, wellName: string) => void;
}

export function WellDraggableItem({
  well,
  isOnCanvas,
  onToggle,
}: WellDraggableItemProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `well-drag-${well.id}`,
      data: { wellId: well.id, wellName: well.well_name },
    });

  const style = transform
    ? {
        transform: `translate(${transform.x}px, ${transform.y}px)`,
        zIndex: 50,
      }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors",
        isDragging && "opacity-50",
        isOnCanvas
          ? "bg-primary/5 border border-primary/10"
          : "hover:bg-muted/60"
      )}
    >
      <span
        {...listeners}
        {...attributes}
        className="cursor-grab text-muted-foreground/40 hover:text-muted-foreground active:cursor-grabbing"
      >
        <GripVertical className="size-3.5" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium leading-tight">
          {well.well_name}
        </p>
        <p className="truncate text-[10px] leading-tight text-muted-foreground">
          {[well.basin, well.well_status].filter(Boolean).join(" · ") ||
            "No basin"}
        </p>
      </div>

      <Button
        variant="ghost"
        size="icon"
        className="size-6 shrink-0 opacity-0 group-hover:opacity-100 data-[on=true]:opacity-100"
        data-on={isOnCanvas}
        onClick={() => onToggle(well.id, well.well_name)}
      >
        {isOnCanvas ? (
          <Check className="size-3 text-primary" />
        ) : (
          <Plus className="size-3" />
        )}
      </Button>
    </div>
  );
}
