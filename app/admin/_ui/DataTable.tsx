"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Columns3, Download } from "lucide-react";
import type { PageMeta } from "../../../lib/admin/adminApi";
import { Button } from "./Button";
import { Checkbox, Input } from "./Form";
import { EmptyState, ErrorState, Skeleton } from "./Feedback";
import { ActionMenu, Popover, usableItems, type MenuItem } from "./Menu";
import { useAdminAuth } from "../../../lib/admin/AdminAuthProvider";
import { cn } from "./cn";
import { useIsMobile } from "./useMedia";

export interface Column<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Header click toggles server-side sort by `sortKey ?? id`. */
  sortable?: boolean;
  sortKey?: string;
  align?: "left" | "right";
  /** CSS width, e.g. "160px". */
  width?: string;
  /** Hidden until enabled in the Columns menu. */
  defaultHidden?: boolean;
  /** Cannot be hidden (default false for the first column only). */
  locked?: boolean;
  /** Auto-fit: dropped from the table first (right to left) when the table would scroll sideways. The user can bring it back in the Columns menu. */
  secondary?: boolean;
  /** Auto-fit: never dropped automatically. Default: first column, locked columns and headers like Status / Total / Amount. */
  keep?: boolean;
  /** Card mode: "title" = card heading (default: first column), "hide" = omit on phones. */
  mobile?: "title" | "hide";
  className?: string;
}
export interface SortState {
  key: string;
  order: "asc" | "desc";
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  /** undefined while first loading. */
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  /** First load (no data yet): skeleton rows. */
  loading?: boolean;
  /** A refetch / page change is in flight: slim progress bar, rows stay visible. */
  fetching?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  meta?: PageMeta;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (limit: number) => void;
  pageSizeOptions?: number[];
  sort?: SortState | null;
  onSortChange?: (sort: SortState | null) => void;
  onRowClick?: (row: T) => void;
  rowActions?: (row: T) => MenuItem[];
  selectable?: boolean;
  selected?: string[];
  onSelectedChange?: (keys: string[]) => void;
  /** Rendered in the bulk bar when something is selected. */
  bulkActions?: (selectedKeys: string[], clear: () => void) => ReactNode;
  /** CSV export hook: wire to `adminDownload(...)`. Shows an Export button while defined. */
  onExport?: () => void | Promise<unknown>;
  /** Extra toolbar content (left of Columns / Export). */
  toolbar?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: ReactNode;
  emptyAction?: ReactNode;
  /** Persist column visibility in localStorage under this key. */
  storageKey?: string;
  className?: string;
}

const SKELETON_ROWS = 8;
/** Headers that carry the meaning of a row: never auto-dropped unless the table is annotated otherwise. */
const KEEP_HEADER = /^(status|state|visibility|total|amount|result|kitchen|customer|order|plan|coupon|code|reason|actor|action|when|date)$/i;

/** Pins (columns the user re-enabled although they do not fit) persist like the hidden list. */
function usePinnedColumns(storageKey?: string) {
  const [pinned, setPinned] = useState<string[]>([]);
  useEffect(() => {
    if (!storageKey) return;
    try {
      const raw = window.localStorage.getItem(`fb_admin_cols_pin_${storageKey}`);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setPinned(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, [storageKey]);
  const update = useCallback(
    (next: string[]) => {
      setPinned(next);
      if (storageKey) window.localStorage.setItem(`fb_admin_cols_pin_${storageKey}`, JSON.stringify(next));
    },
    [storageKey],
  );
  return [pinned, update] as const;
}

function useHiddenColumns(columns: Column<unknown>[], storageKey?: string) {
  const defaults = useMemo(() => columns.filter((c) => c.defaultHidden).map((c) => c.id), [columns]);
  const [hidden, setHidden] = useState<string[]>(defaults);
  // Hydrate saved preference after mount (SSR-safe).
  useEffect(() => {
    if (!storageKey) return;
    try {
      const raw = window.localStorage.getItem(`fb_admin_cols_${storageKey}`);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setHidden(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, [storageKey]);
  const update = useCallback(
    (next: string[]) => {
      setHidden(next);
      if (storageKey) window.localStorage.setItem(`fb_admin_cols_${storageKey}`, JSON.stringify(next));
    },
    [storageKey],
  );
  return [hidden, update] as const;
}

interface RowProps<T> {
  row: T;
  id: string;
  cols: Column<T>[];
  selected: boolean;
  selectable: boolean;
  clickable: boolean;
  getActions?: (row: T) => MenuItem[];
  onToggle: (id: string, on: boolean) => void;
  onClick?: (row: T) => void;
}

function RowInner<T>({ row, id, cols, selected, selectable, clickable, getActions, onToggle, onClick }: RowProps<T>) {
  return (
    <tr
      onClick={clickable ? () => onClick?.(row) : undefined}
      onKeyDown={clickable ? (e) => (e.key === "Enter" && e.target === e.currentTarget ? onClick?.(row) : undefined) : undefined}
      tabIndex={clickable ? 0 : undefined}
      className={cn("group border-b border-[#EEF2F0] transition-colors last:border-0", clickable && "cursor-pointer", selected ? "bg-[#F1FAF6]" : "hover:bg-[#FAFCFB]")}
    >
      {selectable && (
        <td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
          <Checkbox checked={selected} onChange={(v) => onToggle(id, v)} aria-label="Select row" />
        </td>
      )}
      {cols.map((c) => (
        <td key={c.id} className={cn("px-3 py-2.5 align-middle text-[13.5px] text-[#1F2E29]", c.align === "right" && "text-right", c.className)}>
          {c.cell(row)}
        </td>
      ))}
      {getActions && (
        <td className={cn("sticky right-0 w-10 px-2 py-2.5 text-right shadow-[-10px_0_10px_-10px_rgba(15,31,26,.14)]", selected ? "bg-[#F1FAF6]" : "bg-white group-hover:bg-[#FAFCFB]")} onClick={(e) => e.stopPropagation()}>
          <ActionMenu items={getActions(row)} />
        </td>
      )}
    </tr>
  );
}
const Row = memo(RowInner, (a, b) => a.row === b.row && a.selected === b.selected && a.cols === b.cols && a.selectable === b.selectable && a.clickable === b.clickable && a.onClick === b.onClick && a.onToggle === b.onToggle && a.getActions === b.getActions) as typeof RowInner;

function CardInner<T>({ row, id, cols, selected, selectable, clickable, getActions, onToggle, onClick }: RowProps<T>) {
  const visible = cols.filter((c) => c.mobile !== "hide");
  const title = visible.find((c) => c.mobile === "title") ?? visible[0];
  const rest = visible.filter((c) => c !== title);
  return (
    <li className={cn("rounded-xl border bg-white p-3.5 transition-colors", selected ? "border-[#12865F]/40 bg-[#F1FAF6]" : "border-[#E6ECE9]", clickable && "active:bg-[#F6F8F7]")} onClick={clickable ? () => onClick?.(row) : undefined}>
      <div className="flex items-start gap-3">
        {selectable && (
          <div onClick={(e) => e.stopPropagation()} className="pt-0.5">
            <Checkbox checked={selected} onChange={(v) => onToggle(id, v)} aria-label="Select row" />
          </div>
        )}
        <div className="min-w-0 flex-1 text-[14px] font-semibold text-[#0F1F1A]">{title?.cell(row)}</div>
        {getActions && (
          <div onClick={(e) => e.stopPropagation()} className="-mr-1 -mt-1">
            <ActionMenu items={getActions(row)} />
          </div>
        )}
      </div>
      {rest.length > 0 && (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5">
          {rest.map((c) => (
            <div key={c.id} className="min-w-0">
              <dt className="text-[11.5px] font-semibold uppercase tracking-wide text-[#8A9791]">{c.header}</dt>
              <dd className="mt-0.5 break-words text-[13.5px] text-[#1F2E29]">{c.cell(row)}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}
const CardRow = memo(CardInner, (a, b) => a.row === b.row && a.selected === b.selected && a.cols === b.cols && a.selectable === b.selectable && a.clickable === b.clickable && a.onClick === b.onClick && a.onToggle === b.onToggle && a.getActions === b.getActions) as typeof CardInner;

export function DataTable<T>({
  columns, rows, rowKey, loading, fetching, error, onRetry, meta, onPageChange, onPageSizeChange, pageSizeOptions = [10, 20, 50, 100], sort, onSortChange, onRowClick, rowActions: rowActionsProp, selectable, selected = [], onSelectedChange, bulkActions, onExport, toolbar, emptyTitle = "Nothing here yet", emptyDescription, emptyAction, storageKey, className,
}: DataTableProps<T>) {
  const isMobile = useIsMobile();
  const { can } = useAdminAuth();
  // Read-only roles: when no row has a usable action, drop the whole actions column / trigger instead of showing empty menus.
  const rowActions = useMemo(() => (rowActionsProp && rows?.some((r) => usableItems(rowActionsProp(r), can).length > 0) ? rowActionsProp : undefined), [rowActionsProp, rows, can]);
  const [hidden, setHidden] = useHiddenColumns(columns as Column<unknown>[], storageKey);
  const [pinned, setPinned] = usePinnedColumns(storageKey);
  const [exporting, setExporting] = useState(false);
  const [jump, setJump] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [auto, setAuto] = useState<string[]>([]);
  const cols = useMemo(() => columns.filter((c) => !hidden.includes(c.id) && !auto.includes(c.id)), [columns, hidden, auto]);
  // Auto-fit: while the table is wider than its box, drop the least important column (secondary first, right to left).
  const dropOrder = useMemo(() => {
    const droppable = columns.filter((c, i) => i > 0 && !c.locked && !pinned.includes(c.id) && !hidden.includes(c.id) && (c.keep === undefined ? !KEEP_HEADER.test(c.header) : !c.keep)).reverse();
    return [...droppable.filter((c) => c.secondary), ...droppable.filter((c) => !c.secondary)].map((c) => c.id);
  }, [columns, hidden, pinned]);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || isMobile || !rows?.length) return;
    if (el.scrollWidth > el.clientWidth + 1) {
      const next = dropOrder.find((id) => !auto.includes(id));
      if (next) setAuto((a) => [...a, next]);
    }
  }, [rows, cols, dropOrder, auto, isMobile]);
  // The box got wider or narrower (window, sidebar): start over from "everything fits?".
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (Math.abs(el.clientWidth - w) > 1) {
        w = el.clientWidth;
        setAuto([]);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [isMobile]);
  const selSet = useMemo(() => new Set(selected), [selected]);
  const hasRows = !!rows && rows.length > 0;
  const showSkeleton = loading && !rows;
  const pageKeys = useMemo(() => (rows ?? []).map(rowKey), [rows, rowKey]);
  const allOn = hasRows && pageKeys.every((k) => selSet.has(k));
  const someOn = !allOn && pageKeys.some((k) => selSet.has(k));

  const selRef = useRef(selected);
  useEffect(() => {
    selRef.current = selected;
  });
  const toggle = useCallback(
    (id: string, on: boolean) => onSelectedChange?.(on ? [...new Set([...selRef.current, id])] : selRef.current.filter((k) => k !== id)),
    [onSelectedChange],
  );
  const toggleAll = (on: boolean) => onSelectedChange?.(on ? [...new Set([...selected, ...pageKeys])] : selected.filter((k) => !pageKeys.includes(k)));
  const clearSel = useCallback(() => onSelectedChange?.([]), [onSelectedChange]);

  const clickSort = (c: Column<T>) => {
    if (!c.sortable || !onSortChange) return;
    const key = c.sortKey ?? c.id;
    if (!sort || sort.key !== key) onSortChange({ key, order: "asc" });
    else if (sort.order === "asc") onSortChange({ key, order: "desc" });
    else onSortChange(null);
  };

  const doExport = async () => {
    if (!onExport) return;
    setExporting(true);
    try {
      await onExport();
    } finally {
      setExporting(false);
    }
  };

  const lockedIds = new Set(columns.filter((c, i) => c.locked || i === 0).map((c) => c.id));
  const hideable = columns.filter((c) => !lockedIds.has(c.id));
  const page = meta?.page ?? 1;
  const colSpan = cols.length + (selectable ? 1 : 0) + (rowActions ? 1 : 0);
  const from = meta && meta.total ? (meta.page - 1) * meta.limit + 1 : 0;
  const to = meta ? Math.min(meta.total, meta.page * meta.limit) : 0;

  const toolbarNode = (toolbar || hideable.length > 0 || onExport) && (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {toolbar}
      {!isMobile && hideable.length > 0 && (
        <Popover
          width={220}
          label="Columns"
          trigger={({ toggle: t, ref, props }) => (
            <Button ref={ref} size="sm" variant="secondary" leftIcon={<Columns3 className="h-4 w-4" />} onClick={t} {...props}>
              Columns
            </Button>
          )}
        >
          {() => (
            <div className="space-y-0.5 p-1">
              {hideable.map((c) => (
                <div key={c.id} className="rounded-md px-1.5 py-1.5 hover:bg-[#F1F5F3]">
                  <Checkbox
                    checked={!hidden.includes(c.id) && !auto.includes(c.id)}
                    onChange={(v) => {
                      if (!v) {
                        if (pinned.includes(c.id)) setPinned(pinned.filter((p) => p !== c.id));
                        setHidden([...new Set([...hidden, c.id])]);
                        return;
                      }
                      setHidden(hidden.filter((h) => h !== c.id));
                      if (auto.includes(c.id)) {
                        // Wanted although it does not fit: pin it and let the table drop something less important instead.
                        setPinned([...new Set([...pinned, c.id])]);
                        setAuto([]);
                      }
                    }}
                    label={c.header}
                  />
                </div>
              ))}
              {auto.length > 0 && <p className="px-1.5 pb-1 pt-1.5 text-[11.5px] leading-snug text-[#8A9791]">Some columns are hidden to fit your screen. Tick one to show it.</p>}
            </div>
          )}
        </Popover>
      )}
      {onExport && (
        <Button size="sm" variant="secondary" leftIcon={<Download className="h-4 w-4" />} loading={exporting} onClick={doExport}>
          Export CSV
        </Button>
      )}
    </div>
  );

  const body = error && !hasRows ? (
    <ErrorState message={error.message} onRetry={onRetry} />
  ) : showSkeleton ? (
    isMobile ? (
      <ul className="space-y-3 p-3">
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i} className="space-y-3 rounded-xl border border-[#E6ECE9] p-3.5">
            <Skeleton className="h-4 w-2/3" />
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-8" />
              <Skeleton className="h-8" />
            </div>
          </li>
        ))}
      </ul>
    ) : (
      <table className="w-full border-collapse">
        <tbody>
          {Array.from({ length: SKELETON_ROWS }, (_, r) => (
            <tr key={r} className="border-b border-[#EEF2F0] last:border-0">
              {Array.from({ length: Math.max(colSpan, 3) }, (_, c) => (
                <td key={c} className="px-3 py-3.5">
                  <Skeleton className={cn("h-4", c % 3 === 0 ? "w-3/4" : c % 3 === 1 ? "w-1/2" : "w-2/3")} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    )
  ) : !hasRows ? (
    <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
  ) : isMobile ? (
    <ul className="space-y-3 p-3">
      {rows!.map((row, i) => (
        <CardRow key={pageKeys[i]} row={row} id={pageKeys[i]} cols={cols} selected={selSet.has(pageKeys[i])} selectable={!!selectable} clickable={!!onRowClick} getActions={rowActions} onToggle={toggle} onClick={onRowClick} />
      ))}
    </ul>
  ) : (
    <table className="w-full min-w-max border-collapse">
      <thead className="sticky top-0 z-10">
        <tr className="border-b border-[#E6ECE9] bg-[#FAFCFB]">
          {selectable && (
            <th className="w-10 px-3 py-2.5 text-left">
              <Checkbox checked={allOn} indeterminate={someOn} onChange={toggleAll} aria-label="Select all rows on this page" />
            </th>
          )}
          {cols.map((c) => {
            const key = c.sortKey ?? c.id;
            const active = sort?.key === key;
            return (
              <th key={c.id} style={{ width: c.width }} aria-sort={active ? (sort!.order === "asc" ? "ascending" : "descending") : undefined} className={cn("whitespace-nowrap px-3 py-2.5 text-[12px] font-semibold uppercase tracking-wide text-[#6B7A74]", c.align === "right" ? "text-right" : "text-left")}>
                {c.sortable && onSortChange ? (
                  <button type="button" onClick={() => clickSort(c)} className={cn("-mx-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 uppercase tracking-wide transition hover:bg-[#EEF3F1]", active && "text-[#0C6446]")}>
                    {c.header}
                    {active ? sort!.order === "asc" ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" /> : <ChevronsUpDown className="h-3.5 w-3.5 opacity-40" />}
                  </button>
                ) : (
                  c.header
                )}
              </th>
            );
          })}
          {rowActions && <th className="sticky right-0 w-10 bg-[#FAFCFB]" />}
        </tr>
      </thead>
      <tbody>
        {rows!.map((row, i) => (
          <Row key={pageKeys[i]} row={row} id={pageKeys[i]} cols={cols} selected={selSet.has(pageKeys[i])} selectable={!!selectable} clickable={!!onRowClick} getActions={rowActions} onToggle={toggle} onClick={onRowClick} />
        ))}
      </tbody>
    </table>
  );

  return (
    <div className={cn("adm-card relative overflow-hidden", className)}>
      {/* progress bar */}
      <div className={cn("absolute inset-x-0 top-0 z-20 h-0.5 overflow-hidden transition-opacity", fetching && hasRows ? "opacity-100" : "opacity-0")} aria-hidden>
        <div className="adm-skel h-full w-full !bg-[#12865F]/70" />
      </div>

      {selectable && selected.length > 0 ? (
        <div className="adm-fade flex flex-wrap items-center gap-2 border-b border-[#CDEBDD] bg-[#E9F7F0] px-4 py-2.5">
          <span className="text-[13.5px] font-semibold text-[#0C6446]">{selected.length} selected</span>
          <div className="flex flex-wrap items-center gap-2">{bulkActions?.(selected, clearSel)}</div>
          <Button size="sm" variant="ghost" className="ml-auto" onClick={clearSel}>
            Clear
          </Button>
        </div>
      ) : (
        toolbarNode && <div className="border-b border-[#EEF2F0] px-3 py-2.5 sm:px-4">{toolbarNode}</div>
      )}

      <div ref={scrollRef} className={cn("adm-scroll transition-opacity duration-150", !isMobile && "max-h-[calc(100dvh-280px)] min-h-[200px] overflow-auto", isMobile && "bg-[#FAFCFB]", fetching && hasRows && "opacity-70")}>{body}</div>

      {meta && hasRows && (
        <div className="flex flex-col gap-3 border-t border-[#E6ECE9] bg-white px-3 py-3 text-[13px] text-[#5B6B65] sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>
              <span className="font-semibold text-[#0F1F1A]">{from}–{to}</span> of <span className="font-semibold text-[#0F1F1A]">{meta.total.toLocaleString("en-IN")}</span>
            </span>
            {onPageSizeChange && (
              <label className="flex items-center gap-2">
                Rows
                <select value={meta.limit} onChange={(e) => onPageSizeChange(Number(e.target.value))} className="h-8 rounded-lg border border-[#DDE5E1] bg-white px-2 text-[13px] text-[#0F1F1A] focus:border-[#12865F] focus:outline-none">
                  {[...new Set([...pageSizeOptions, meta.limit])].sort((a, b) => a - b).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div className="flex items-center gap-2">
            {meta.totalPages > 2 && onPageChange && (
              <form
                className="mr-1 hidden items-center gap-1.5 sm:flex"
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = Math.min(meta.totalPages, Math.max(1, parseInt(jump, 10) || 0));
                  if (n) onPageChange(n);
                  setJump("");
                }}
              >
                <span>Go to</span>
                <Input value={jump} onChange={(e) => setJump(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder={String(page)} aria-label="Jump to page" className="!h-8 !w-14 !px-2 text-center" />
              </form>
            )}
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPageChange?.(page - 1)} aria-label="Previous page">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[72px] text-center tabular-nums">
              Page <span className="font-semibold text-[#0F1F1A]">{page}</span> / {Math.max(1, meta.totalPages)}
            </span>
            <Button size="sm" variant="secondary" disabled={!meta.hasNextPage} onClick={() => onPageChange?.(page + 1)} aria-label="Next page">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
