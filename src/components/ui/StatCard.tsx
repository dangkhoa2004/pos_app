import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Card, Skeleton } from "./primitives";

/** A headline number on the dashboard. */
export function StatCard({
  label,
  value,
  hint,
  icon,
  loading = false,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: ReactNode;
  loading?: boolean;
  className?: string;
}) {
  return (
    <Card className={cn("flex items-start gap-4", className)}>
      <div className="glass-chip flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-primary">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-text-secondary">{label}</p>
        {loading ? (
          <Skeleton className="mt-2 h-6 w-28" />
        ) : (
          <p className="mt-1 truncate text-xl font-semibold tracking-tight text-text-primary">
            {value}
          </p>
        )}
        {hint ? <p className="mt-0.5 text-xs text-text-muted">{hint}</p> : null}
      </div>
    </Card>
  );
}
