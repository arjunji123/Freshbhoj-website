"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { onboardingApi } from "../../../lib/kitchenApi";
import { Field, TextInput } from "./ui";

export type UsernameStatus = "empty" | "invalid" | "checking" | "available" | "taken";

/** Same rules as the backend: 3-30 chars, letters/digits/./_, start and end alphanumeric, no doubled separators. */
export function validateUsernameFormat(value: string): string | null {
  if (value.length < 3) return "Use at least 3 characters.";
  if (value.length > 30) return "Use 30 characters or fewer.";
  if (!/^[a-z0-9._]+$/.test(value)) return "Only letters, numbers, . and _ are allowed.";
  if (!/^[a-z0-9]/.test(value) || !/[a-z0-9]$/.test(value)) return "Must start and end with a letter or number.";
  if (/[._]{2}/.test(value)) return "Don't use two . or _ in a row.";
  return null;
}

/** "Annapurna Kitchen" -> "annapurna_kitchen"; null when nothing usable comes out. */
export function suggestUsername(name: string): string | null {
  const s = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30)
    .replace(/_+$/, "");
  return validateUsernameFormat(s) ? null : s;
}

/**
 * Validates locally first, then checks availability after a short pause.
 * `current` is the kitchen's own saved username: it is always fine and needs no request.
 */
export function useUsernameCheck(value: string, current: string | null) {
  const [remote, setRemote] = useState<{ value: string; available: boolean; reason: string | null } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const formatError = value ? validateUsernameFormat(value) : null;
  const isOwn = !!current && value === current;
  const needsRequest = !!value && !formatError && !isOwn;

  useEffect(() => {
    if (!needsRequest) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      onboardingApi
        .usernameAvailable(value)
        .then((res) => {
          if (cancelled) return; // stale response
          setFailed(null);
          setRemote({ value, available: res.available, reason: res.reason });
        })
        .catch(() => {
          if (!cancelled) setFailed(value);
        });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, needsRequest]);

  let status: UsernameStatus;
  let message: string | null = null;
  if (!value) status = "empty";
  else if (formatError) {
    status = "invalid";
    message = formatError;
  } else if (isOwn) status = "available";
  else if (remote && remote.value === value) {
    status = remote.available ? "available" : "taken";
    if (!remote.available) message = remote.reason ?? "That username is already taken.";
  } else if (failed === value) {
    status = "invalid";
    message = "Could not check availability, please try again.";
  } else status = "checking";

  return { status, message, isOk: status === "available" };
}

export function UsernameField({
  value,
  onChange,
  status,
  message,
}: {
  value: string;
  onChange: (v: string) => void;
  status: UsernameStatus;
  message: string | null;
}) {
  return (
    <Field label="Username">
      <div>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400 pointer-events-none">@</span>
          <TextInput
            value={value}
            onChange={(e) => onChange(e.target.value.toLowerCase().replace(/\s/g, ""))}
            maxLength={30}
            placeholder="annapurna_kitchen"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="!pl-9"
          />
        </div>
        <p className="mt-1.5 text-xs text-slate-400">
          Unique to your kitchen. Shown under your name and your stories. Letters, numbers, . and _
        </p>
        {status === "checking" ? <p className="mt-1 text-xs font-semibold text-slate-500">Checking availability...</p> : null}
        {status === "available" ? (
          <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-emerald-600">
            <Check size={13} /> @{value} is available
          </p>
        ) : null}
        {status === "invalid" || status === "taken" ? <p className="mt-1 text-xs font-semibold text-red-600">{message}</p> : null}
      </div>
    </Field>
  );
}
