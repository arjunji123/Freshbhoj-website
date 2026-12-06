import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "./cn";
import { Skeleton } from "./Feedback";
import { Sparkline } from "./charts";

export interface StatCardProps {
  label: string;
  value: ReactNode;
  /** Percent change vs previous period (e.g. 12.5, -3). */
  delta?: number | null;
  deltaLabel?: string;
  /** For costs / refunds a rise is bad: flips the delta colours. */
  invertDelta?: boolean;
  spark?: number[];
  icon?: ReactNode;
  hint?: ReactNode;
  loading?: boolean;
  href?: string;
  className?: string;
}

export function StatCard({ label, value, delta, deltaLabel = "vs previous", invertDelta, spark, icon, hint, loading, className }: StatCardProps) {
  const good = delta === null || delta === undefined ? null : invertDelta ? delta < 0 : delta > 0;
  return (
    <div className={cn("adm-card flex min-w-0 flex-col gap-3 p-4 transition-shadow duration-200 hover:shadow-[0_4px_16px_rgba(15,31,26,.07)] sm:p-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[13px] font-semibold text-[#5B6B65]">{label}</span>
        {icon && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#E6F6EF] text-[#12865F] [&>svg]:h-4 [&>svg]:w-4">{icon}</span>}
      </div>
      <div className="min-w-0">
        {loading ? <Skeleton className="h-8 w-24" /> : <div className="break-words text-[26px] font-bold leading-none tracking-tight tabular-nums text-[#0F1F1A]">{value}</div>}
        <div className="mt-2 flex min-h-[18px] items-center gap-1.5 text-[12.5px]">
          {loading ? (
            <Skeleton className="h-3.5 w-32" />
          ) : (
            <>
              {delta !== null && delta !== undefined && (
                <span className={cn("inline-flex items-center gap-0.5 font-semibold", delta === 0 ? "text-[#8A9791]" : good ? "text-[#0C6446]" : "text-[#C43030]")}>
                  {delta > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : delta < 0 ? <ArrowDownRight className="h-3.5 w-3.5" /> : null}
                  {Math.abs(delta).toFixed(delta % 1 ? 1 : 0)}%
                </span>
              )}
              <span className="truncate text-[#8A9791]">{delta !== null && delta !== undefined ? deltaLabel : hint}</span>
            </>
          )}
        </div>
      </div>
      {spark && !loading && <Sparkline values={spark} fluid color={good === false ? "#D14343" : "#12865F"} className="-mb-1 h-8 w-full" />}
    </div>
  );
}
