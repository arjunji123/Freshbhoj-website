"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";

const LENGTH = 6;

/** Six single-digit boxes: auto-advance, paste a whole code, backspace/arrow navigation. */
export default function OtpInput({
  value,
  onChange,
  onComplete,
  hasError = false,
  disabled = false,
  describedBy,
}: {
  value: string;
  onChange: (next: string) => void;
  /** Called once the sixth digit is in (typed or pasted). */
  onComplete?: (code: string) => void;
  hasError?: boolean;
  disabled?: boolean;
  describedBy?: string;
}) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  const commit = (next: string) => {
    onChange(next);
    if (next.length === LENGTH) onComplete?.(next);
  };

  const setDigit = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, "");
    if (!d) return;
    // Some keyboards/autofill drop the whole code into one box.
    if (d.length > 1) {
      const code = d.slice(0, LENGTH);
      commit(code);
      boxes.current[Math.min(code.length, LENGTH - 1)]?.focus();
      return;
    }
    const arr = value.padEnd(LENGTH, " ").split("");
    arr[i] = d;
    commit(arr.join("").replace(/ /g, "").slice(0, LENGTH));
    if (i < LENGTH - 1) boxes.current[i + 1]?.focus();
  };

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (value[i]) onChange(value.slice(0, i) + value.slice(i + 1));
      else if (i > 0) {
        onChange(value.slice(0, i - 1) + value.slice(i));
        boxes.current[i - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && i > 0) boxes.current[i - 1]?.focus();
    else if (e.key === "ArrowRight" && i < LENGTH - 1) boxes.current[i + 1]?.focus();
  };

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const d = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, LENGTH);
    if (!d) return;
    e.preventDefault();
    commit(d);
    boxes.current[Math.min(d.length, LENGTH - 1)]?.focus();
  };

  return (
    <div className="flex gap-2 sm:gap-3 justify-between" onPaste={onPaste} role="group" aria-label="One-time code">
      {Array.from({ length: LENGTH }).map((_, i) => (
        <input
          key={i}
          ref={(el) => {
            boxes.current[i] = el;
          }}
          value={value[i] ?? ""}
          onChange={(e) => setDigit(i, e.target.value)}
          onKeyDown={(e) => onKey(i, e)}
          onFocus={(e) => e.target.select()}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoFocus={i === 0}
          disabled={disabled}
          aria-label={`Digit ${i + 1} of ${LENGTH}`}
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy}
          className={`min-w-0 flex-1 aspect-[4/5] max-w-[56px] text-center text-xl sm:text-2xl font-extrabold rounded-xl sm:rounded-2xl bg-white border-2 outline-none transition-all text-[#0D1B1E] focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/15 disabled:opacity-60 ${
            value[i] ? "border-[#12865F]/60 bg-[#EEFBF4]" : hasError ? "border-red-300" : "border-slate-200"
          }`}
        />
      ))}
    </div>
  );
}
