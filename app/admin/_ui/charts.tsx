"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "./cn";
import { formatCompact } from "../../../lib/admin/format";

export const CHART_COLORS = ["#12865F", "#1E7BD8", "#F2A900", "#7C54D6", "#D14343", "#8A9791"];

export interface ChartSeries {
  key: string;
  label: string;
  color?: string;
}
/** One row per x category. `x` is the label; other keys are numeric series values. */
export type ChartRow = { x: string } & Record<string, number | string | null>;

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceMax(max: number) {
  if (max <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(max)));
  const n = max / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const flip = x > width * 0.6;
  return (
    <div className="pointer-events-none absolute z-10 min-w-[120px] rounded-lg border border-[#E6ECE9] bg-white/95 px-3 py-2 text-[12.5px] shadow-[0_8px_24px_rgba(15,31,26,.14)] backdrop-blur" style={{ left: x, top: Math.max(0, y), transform: `translate(${flip ? "calc(-100% - 12px)" : "12px"}, 0)` }}>
      {children}
    </div>
  );
}
function TipRows({ title, rows }: { title: string; rows: Array<{ label: string; value: string; color: string }> }) {
  return (
    <>
      <div className="mb-1 font-semibold text-[#0F1F1A]">{title}</div>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#5B6B65]">
            <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />
            {r.label}
          </span>
          <span className="font-semibold tabular-nums text-[#0F1F1A]">{r.value}</span>
        </div>
      ))}
    </>
  );
}

function Legend({ series }: { series: ChartSeries[] }) {
  if (series.length < 2) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#5B6B65]">
      {series.map((s, i) => (
        <span key={s.key} className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: s.color ?? CHART_COLORS[i % CHART_COLORS.length] }} />
          {s.label}
        </span>
      ))}
    </div>
  );
}

interface XYProps {
  data: ChartRow[];
  series: ChartSeries[];
  height?: number;
  /** Axis + tooltip value formatter. Default: compact number. */
  formatValue?: (v: number) => string;
  className?: string;
  /** aria-label summary. */
  label?: string;
}
const PAD = { t: 10, r: 12, b: 24, l: 40 };

function useXY(data: ChartRow[], series: ChartSeries[], stacked: boolean) {
  return useMemo(() => {
    let max = 0;
    for (const r of data) {
      if (stacked) max = Math.max(max, series.reduce((a, s) => a + num(r[s.key]), 0));
      else for (const s of series) max = Math.max(max, num(r[s.key]));
    }
    return niceMax(max);
  }, [data, series, stacked]);
}

function Axes({ w, h, top, ticks, fmt, data, step }: { w: number; h: number; top: number; ticks: number; fmt: (v: number) => string; data: ChartRow[]; step: (i: number) => number }) {
  const ys = Array.from({ length: ticks + 1 }, (_, i) => i);
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor((w - PAD.l) / 64))));
  return (
    <g>
      {ys.map((i) => {
        const y = PAD.t + (h * i) / ticks;
        return (
          <g key={i}>
            <line x1={PAD.l} x2={w - PAD.r} y1={y} y2={y} stroke="#EEF2F0" strokeDasharray={i === ticks ? undefined : "3 4"} />
            <text x={PAD.l - 8} y={y + 4} textAnchor="end" className="fill-[#8A9791] text-[11px]">
              {fmt(top - (top * i) / ticks)}
            </text>
          </g>
        );
      })}
      {data.map((r, i) =>
        i % every === 0 ? (
          <text key={i} x={step(i)} y={PAD.t + h + 17} textAnchor="middle" className="fill-[#8A9791] text-[11px]">
            {r.x}
          </text>
        ) : null,
      )}
    </g>
  );
}

function XYFrame({ height, className, data, series, fmt, stacked, label, kind, area }: XYProps & { fmt: (v: number) => string; stacked: boolean; kind: "line" | "bar"; area?: boolean }) {
  const [wrap, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const uid = useId().replace(/:/g, "");
  const H = height ?? 240;
  const top = useXY(data, series, stacked);
  const w = width || 320;
  const ih = H - PAD.t - PAD.b;
  const iw = Math.max(10, w - PAD.l - PAD.r);
  const n = data.length;
  const xAt = (i: number) => (kind === "bar" ? PAD.l + (iw / n) * (i + 0.5) : PAD.l + (n <= 1 ? iw / 2 : (iw * i) / (n - 1)));
  const yAt = (v: number) => PAD.t + ih - (v / top) * ih;
  const color = (i: number) => series[i].color ?? CHART_COLORS[i % CHART_COLORS.length];

  const onMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - rect.left;
      let idx: number;
      if (kind === "bar") idx = Math.floor(((px - PAD.l) / iw) * n);
      else idx = Math.round(n <= 1 ? 0 : ((px - PAD.l) / iw) * (n - 1));
      setHover(idx < 0 || idx >= n ? null : idx);
    },
    [kind, iw, n],
  );

  const hoverRow = hover !== null ? data[hover] : null;
  const barW = Math.min(36, (iw / Math.max(n, 1)) * (stacked || series.length === 1 ? 0.6 : 0.78));
  const gw = barW / (stacked ? 1 : series.length);

  return (
    <div className={className}>
      <div ref={wrap} className="relative w-full select-none" style={{ height: H }}>
        {width > 0 && n > 0 && (
          <svg width={w} height={H} role="img" aria-label={label ?? "Chart"} onPointerMove={onMove} onPointerLeave={() => setHover(null)} className="touch-pan-y">
            <Axes w={w} h={ih} top={top} ticks={4} fmt={fmt} data={data} step={xAt} />
            {kind === "line" &&
              series.map((s, si) => {
                const pts = data.map((r, i) => [xAt(i), yAt(num(r[s.key]))] as const);
                const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
                const c = color(si);
                return (
                  <g key={s.key}>
                    {area && (
                      <>
                        <defs>
                          <linearGradient id={`${uid}-${si}`} x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0" stopColor={c} stopOpacity=".22" />
                            <stop offset="1" stopColor={c} stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path d={`${d} L${pts[pts.length - 1][0]} ${PAD.t + ih} L${pts[0][0]} ${PAD.t + ih} Z`} fill={`url(#${uid}-${si})`} />
                      </>
                    )}
                    <path d={d} fill="none" stroke={c} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                    {n <= 31 && pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={hover === i ? 4.5 : 2.2} fill={hover === i ? "#fff" : c} stroke={c} strokeWidth={hover === i ? 2 : 0} />)}
                  </g>
                );
              })}
            {kind === "bar" &&
              data.map((r, i) => {
                let acc = 0;
                return (
                  <g key={i} opacity={hover === null || hover === i ? 1 : 0.55} style={{ transition: "opacity .12s" }}>
                    {series.map((s, si) => {
                      const v = num(r[s.key]);
                      const hgt = (v / top) * ih;
                      const x = stacked ? xAt(i) - barW / 2 : xAt(i) - barW / 2 + si * gw;
                      const y = stacked ? yAt(acc + v) : yAt(v);
                      acc += v;
                      return <rect key={s.key} x={x} y={y} width={Math.max(2, gw - (stacked ? 0 : 2))} height={Math.max(0, hgt)} rx={3} fill={color(si)} style={{ transformOrigin: `${x}px ${PAD.t + ih}px`, animation: "adm-bar .5s cubic-bezier(.2,.8,.2,1) both" }} />;
                    })}
                  </g>
                );
              })}
            {kind === "line" && hover !== null && <line x1={xAt(hover)} x2={xAt(hover)} y1={PAD.t} y2={PAD.t + ih} stroke="#C5D1CC" strokeDasharray="3 3" />}
          </svg>
        )}
        {hoverRow && hover !== null && (
          <Tooltip x={xAt(hover)} y={PAD.t} width={w}>
            <TipRows title={hoverRow.x} rows={series.map((s, i) => ({ label: s.label, value: fmt(num(hoverRow[s.key])), color: color(i) }))} />
          </Tooltip>
        )}
        {n === 0 && width > 0 && <div className="absolute inset-0 grid place-items-center text-[13px] text-[#8A9791]">No data for this period</div>}
      </div>
      <Legend series={series} />
    </div>
  );
}

/** Multi-series line chart. */
export function LineChart({ formatValue = formatCompact as (v: number) => string, ...p }: XYProps) {
  return <XYFrame {...p} fmt={formatValue} stacked={false} kind="line" />;
}
/** Line chart with a soft gradient fill. */
export function AreaChart({ formatValue = formatCompact as (v: number) => string, ...p }: XYProps) {
  return <XYFrame {...p} fmt={formatValue} stacked={false} kind="line" area />;
}
/** Grouped (default) or stacked bars. */
export function BarChart({ formatValue = formatCompact as (v: number) => string, stacked, ...p }: XYProps & { stacked?: boolean }) {
  return <XYFrame {...p} fmt={formatValue} stacked={!!stacked} kind="bar" />;
}

export interface DonutDatum {
  label: string;
  value: number;
  color?: string;
}
export function DonutChart({ data, size = 168, thickness = 22, centerLabel, centerValue, formatValue = formatCompact as (v: number) => string, className }: { data: DonutDatum[]; size?: number; thickness?: number; centerLabel?: string; centerValue?: string; formatValue?: (v: number) => string; className?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((a, d) => a + Math.max(0, d.value), 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let off = 0;
  const col = (i: number) => data[i].color ?? CHART_COLORS[i % CHART_COLORS.length];
  return (
    <div className={cn("@container", className)}>
    <div className="flex flex-col items-center gap-5 @[400px]:flex-row">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} role="img" aria-label="Distribution chart" className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#EEF2F0" strokeWidth={thickness} />
          {total > 0 &&
            data.map((d, i) => {
              const len = (Math.max(0, d.value) / total) * c;
              const el = (
                <circle
                  key={d.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={col(i)}
                  strokeWidth={hover === i ? thickness + 4 : thickness}
                  strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
                  strokeDashoffset={-off}
                  style={{ transition: "stroke-width .15s, opacity .15s" }}
                  opacity={hover === null || hover === i ? 1 : 0.45}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                />
              );
              off += len;
              return el;
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-[20px] font-bold leading-none tabular-nums text-[#0F1F1A]">{hover !== null ? formatValue(data[hover].value) : (centerValue ?? formatValue(total))}</div>
            <div className="mt-1 max-w-[88px] truncate text-[11.5px] text-[#8A9791]">{hover !== null ? data[hover].label : (centerLabel ?? "Total")}</div>
          </div>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-1.5">
        {data.map((d, i) => (
          <li key={d.label} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} className="flex items-center justify-between gap-3 rounded-md px-1.5 py-1 text-[13px] transition hover:bg-[#F6F8F7]">
            <span className="flex min-w-0 items-center gap-2 text-[#3D4D47]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: col(i) }} />
              <span className="truncate">{d.label}</span>
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-[#0F1F1A]">
              {formatValue(d.value)} <span className="font-normal text-[#8A9791]">{total ? `${Math.round((d.value / total) * 100)}%` : ""}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
    </div>
  );
}

/** Tiny inline trend line. */
export function Sparkline({ values, color = "#12865F", width = 96, height = 32, fluid, className }: { values: number[]; color?: string; width?: number; height?: number; fluid?: boolean; className?: string }) {
  const uid = useId().replace(/:/g, "");
  if (values.length < 2) return <div style={{ width, height }} className={className} aria-hidden />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * width, 3 + (height - 6) * (1 - (v - min) / span)] as const);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  return (
    <svg width={fluid ? undefined : width} height={fluid ? undefined : height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio={fluid ? "none" : undefined} className={className} aria-hidden>
      <defs>
        <linearGradient id={uid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".2" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${width} ${height} L0 ${height} Z`} fill={`url(#${uid})`} />
      <path d={d} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
