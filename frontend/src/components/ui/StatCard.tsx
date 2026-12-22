import type { LucideIcon } from "lucide-react";
import { Card } from "./Card";
import { cn } from "@/lib/cn";

type AccentTone = "purple" | "emerald" | "rose" | "amber" | "sky";

export interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  trend?: string;
  icon: LucideIcon;
  tone?: AccentTone;
  className?: string;
}

const toneStyles: Record<AccentTone, string> = {
  purple: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  emerald: "bg-emerald-500/15 text-emerald-400 border-emerald-500/45",
  rose: "bg-rose-500/15 text-rose-400 border-rose-500/45",
  amber: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  sky: "bg-sky-500/15 text-sky-400 border-sky-500/40",
};

const cardBorderTones: Record<AccentTone, string> = {
  purple: "border-amber-500/35",
  emerald: "border-emerald-500/45",
  rose: "border-rose-500/45",
  amber: "border-amber-500/40",
  sky: "border-amber-500/35",
};

export function StatCard({
  label,
  value,
  subtitle,
  trend,
  icon: Icon,
  tone = "purple",
  className,
}: StatCardProps) {
  return (
    <Card
      className={cn(
        "p-4 sm:p-5 transition-colors hover:border-amber-400/60",
        cardBorderTones[tone],
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {value}
          </p>
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border",
            toneStyles[tone]
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          {subtitle && (
            <span className="text-muted-foreground">{subtitle}</span>
          )}
          {trend && (
            <span className="font-medium text-violet-700">{trend}</span>
          )}
        </div>
      )}
    </Card>
  );
}
