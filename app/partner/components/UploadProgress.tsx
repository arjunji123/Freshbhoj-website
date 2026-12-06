"use client";

/** Slim determinate progress bar for direct uploads (null = hidden). Announces progress to screen readers. */
export function UploadProgress({ percent, label = "Uploading" }: { percent: number | null; label?: string }) {
  if (percent === null) return null;
  return (
    <div className="flex flex-col gap-1" data-testid="upload-progress">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      >
        <div className="h-full rounded-full bg-[#12865F] transition-[width] duration-150" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-xs font-semibold text-slate-500">
        {percent >= 100 ? "Finishing up…" : `${label}… ${percent}%`}
      </p>
    </div>
  );
}
