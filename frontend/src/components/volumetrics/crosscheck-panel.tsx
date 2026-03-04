"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { CrossCheckItem } from "@/types/volumetrics";
import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";

interface Props {
  comparisons: CrossCheckItem[];
}

const statusConfig = {
  green: {
    icon: CheckCircle2,
    color: "text-green-400",
    bg: "bg-green-500/10 border-green-500/30",
    badge: "bg-green-500/20 text-green-400",
  },
  yellow: {
    icon: AlertTriangle,
    color: "text-yellow-400",
    bg: "bg-yellow-500/10 border-yellow-500/30",
    badge: "bg-yellow-500/20 text-yellow-400",
  },
  red: {
    icon: XCircle,
    color: "text-red-400",
    bg: "bg-red-500/10 border-red-500/30",
    badge: "bg-red-500/20 text-red-400",
  },
};

export function CrossCheckPanel({ comparisons }: Props) {
  if (comparisons.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">Cross-Check Validation</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {comparisons.map((comp, idx) => {
          const cfg = statusConfig[comp.status];
          const Icon = cfg.icon;

          return (
            <div
              key={idx}
              className={`rounded-md border p-3 ${cfg.bg}`}
            >
              <div className="mb-2 flex items-center gap-2">
                <Icon className={`h-4 w-4 ${cfg.color}`} />
                <span className="text-xs font-medium">
                  {comp.method_a} vs {comp.method_b}
                </span>
                <Badge className={`ml-auto text-[10px] ${cfg.badge}`}>
                  {comp.difference_pct.toFixed(0)}% diff
                </Badge>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {comp.message}
              </p>
              {comp.implied_rf !== null && (
                <p className="mt-1.5 text-[11px] font-medium">
                  Implied RF: {(comp.implied_rf * 100).toFixed(1)}%
                </p>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
