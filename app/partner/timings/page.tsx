"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CalendarOff, Plus, Trash2 } from "lucide-react";
import { ApiError, kitchenProfileApi, operatingHoursApi } from "../../../lib/kitchenApi";
import type { ClosureRange, DayOfWeek, HolidayOverride, OperatingHoursDay } from "../../../lib/types";
import { formatRange, timingProblem } from "../../../lib/timing";
import { Badge, Button, Card, ConfirmDialog, EmptyState, Field, PageHeader, Spinner, TextInput, Toggle } from "../components/ui";

const DAY_ORDER: DayOfWeek[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const DAY_LABEL: Record<DayOfWeek, string> = {
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
};

/** Today's date in the browser's local zone as YYYY-MM-DD. `toISOString()` is UTC, which is yesterday for part of every IST morning. */
function localDateString(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** True only for a real calendar day (rejects 2026-02-31 and half-typed values). Pure UTC maths, so no timezone can shift it. */
function isRealCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
}

/** Formats a YYYY-MM-DD (or ISO) date without letting the viewer's timezone move it to another day. */
function formatHolidayDate(value: string): string {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** Both fields of a session must be set together, or neither — mirrors the backend's rule so we never send a half-pair. */
function sessionPairValid(start: string, end: string): boolean {
  return (start === "" && end === "") || (start !== "" && end !== "");
}

export default function TimingsPage() {
  const [weekly, setWeekly] = useState<OperatingHoursDay[]>([]);
  const [holidays, setHolidays] = useState<HolidayOverride[]>([]);
  const [closures, setClosures] = useState<ClosureRange[]>([]);
  const [isAcceptingOrders, setIsAcceptingOrders] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isToggling, setIsToggling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setIsLoading(true);
    try {
      const [hoursRes, profileRes] = await Promise.all([operatingHoursApi.get(), kitchenProfileApi.get()]);
      setWeekly(hoursRes.weekly);
      setHolidays(hoursRes.holidays);
      setClosures(hoursRes.closures ?? []);
      setIsAcceptingOrders(profileRes.isAcceptingOrders);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your operating hours, please try again");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  /** Closures change the holiday list too (each closed day is an override), so re-read both. */
  const reloadSchedule = async () => {
    const res = await operatingHoursApi.get();
    setHolidays(res.holidays);
    setClosures(res.closures ?? []);
  };

  const handleToggleAccepting = async () => {
    setIsToggling(true);
    try {
      const updated = await kitchenProfileApi.setAcceptingOrders(!isAcceptingOrders);
      setIsAcceptingOrders(updated.isAcceptingOrders);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update, please try again");
    } finally {
      setIsToggling(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner className="w-8 h-8 text-[#12865F]" />
      </div>
    );
  }

  if (error && weekly.length === 0) {
    return (
      <div>
        <PageHeader title="Timings" subtitle="Your weekly hours, holidays, and emergency stop" />
        <Card>
          <EmptyState title="Couldn't load your hours" description={error} action={<Button onClick={load}>Retry</Button>} />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Timings" subtitle="Your weekly hours, holidays, and emergency stop" />

      {error ? <p className="text-xs font-semibold text-red-600 mb-4">{error}</p> : null}

      {/* Emergency Close */}
      <Card className="mb-6 !bg-red-50/60 border-red-100">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle size={18} />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900">Emergency close</p>
              <p className="text-xs text-slate-500 max-w-md">Stop all incoming orders immediately for today — your regular hours resume automatically tomorrow.</p>
            </div>
          </div>
          <Toggle
            checked={isAcceptingOrders}
            onChange={handleToggleAccepting}
            onLabel="Taking orders"
            offLabel="Closed"
            tone="light"
            disabled={isToggling}
            className="bg-white rounded-2xl px-4 py-3 shrink-0 border border-red-100 text-slate-700"
          />
        </div>
      </Card>

      {/* Holiday mode: a date range the kitchen is closed, with a message customers see */}
      <ClosuresSection closures={closures} reload={reloadSchedule} />

      {/* Weekly grid */}
      <div className="flex flex-col gap-3 mb-8">
        {DAY_ORDER.map((day) => {
          const row = weekly.find((w) => w.dayOfWeek === day);
          if (!row) return null;
          return <DayRow key={day} day={day} initial={row} onSaved={(updated) => setWeekly((prev) => prev.map((w) => (w.dayOfWeek === day ? updated : w)))} />;
        })}
      </div>

      {/* Holidays */}
      <HolidaysSection holidays={holidays} setHolidays={setHolidays} reload={reloadSchedule} />
    </div>
  );
}

function DayRow({
  day,
  initial,
  onSaved,
}: {
  day: DayOfWeek;
  initial: OperatingHoursDay;
  onSaved: (updated: OperatingHoursDay) => void;
}) {
  const [isClosed, setIsClosed] = useState(initial.isClosed);
  const [s1Start, setS1Start] = useState(initial.session1Start ?? "");
  const [s1End, setS1End] = useState(initial.session1End ?? "");
  const [s2Start, setS2Start] = useState(initial.session2Start ?? "");
  const [s2End, setS2End] = useState(initial.session2End ?? "");
  const [overnight, setOvernight] = useState(initial.isOvernight ?? false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const isDirty =
    isClosed !== initial.isClosed ||
    overnight !== (initial.isOvernight ?? false) ||
    s1Start !== (initial.session1Start ?? "") ||
    s1End !== (initial.session1End ?? "") ||
    s2Start !== (initial.session2Start ?? "") ||
    s2End !== (initial.session2End ?? "");

  const session1Ok = sessionPairValid(s1Start, s1End);
  const session2Ok = sessionPairValid(s2Start, s2End);

  const handleSave = async () => {
    if (!session1Ok || !session2Ok) {
      setError("Fill in both the start and end time for a session, or clear both.");
      return;
    }
    const problem = isClosed ? null : timingProblem(s1Start, s1End, overnight) ?? timingProblem(s2Start, s2End, overnight);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setSaved(false);
    setIsSaving(true);
    try {
      const updated = await operatingHoursApi.updateDay(day, {
        isClosed,
        isOvernight: overnight,
        session1Start: s1Start || undefined,
        session1End: s1End || undefined,
        session2Start: s2Start || undefined,
        session2End: s2End || undefined,
      });
      onSaved(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save, please try again");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="!p-4 lg:!p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-1">
        <p className="text-sm font-extrabold text-slate-900 w-24 shrink-0">{DAY_LABEL[day]}</p>
        <Toggle
          checked={!isClosed}
          onChange={() => setIsClosed((v) => !v)}
          onLabel="Open"
          offLabel="Closed"
          tone="light"
          className="ml-auto text-slate-500"
        />
      </div>

      {!isClosed ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Session 1 (e.g. Lunch)</p>
            <div className="flex items-center gap-2">
              <TextInput type="time" aria-label={`${DAY_LABEL[day]} session 1 opens`} value={s1Start} onChange={(e) => setS1Start(e.target.value)} />
              <span className="text-slate-300 text-xs">to</span>
              <TextInput type="time" aria-label={`${DAY_LABEL[day]} session 1 closes`} value={s1End} onChange={(e) => setS1End(e.target.value)} />
            </div>
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Session 2 (e.g. Dinner)</p>
            <div className="flex items-center gap-2">
              <TextInput type="time" aria-label={`${DAY_LABEL[day]} session 2 opens`} value={s2Start} onChange={(e) => setS2Start(e.target.value)} />
              <span className="text-slate-300 text-xs">to</span>
              <TextInput type="time" aria-label={`${DAY_LABEL[day]} session 2 closes`} value={s2End} onChange={(e) => setS2End(e.target.value)} />
            </div>
          </div>
        </div>
      ) : null}

      {!isClosed ? (
        <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-500 w-fit cursor-pointer">
          <input
            type="checkbox"
            checked={overnight}
            onChange={(e) => setOvernight(e.target.checked)}
            className="w-4 h-4 accent-[#12865F]"
            aria-label={`${DAY_LABEL[day]} closes after midnight`}
          />
          Closes after midnight (e.g. 6 pm to 2 am)
        </label>
      ) : null}

      {error ? <p role="alert" className="text-xs font-semibold text-red-600 mt-3">{error}</p> : null}

      <div className="flex items-center gap-3 mt-3">
        <Button variant="outline" className="!py-2 !px-4 !text-xs" onClick={handleSave} loading={isSaving} disabled={!isDirty}>
          Save
        </Button>
        {saved && !isDirty ? <span className="text-xs font-semibold text-emerald-600">Saved</span> : null}
      </div>
    </Card>
  );
}

function HolidaysSection({
  holidays: allOverrides,
  setHolidays,
  reload,
}: {
  holidays: HolidayOverride[];
  setHolidays: React.Dispatch<React.SetStateAction<HolidayOverride[]>>;
  reload: () => Promise<void>;
}) {
  // Whole-day closures live in "Holiday mode" above; this list is for one-off custom hours.
  const holidays = allOverrides.filter((h) => !h.isClosed);
  const [showForm, setShowForm] = useState(false);
  const [date, setDate] = useState("");
  const [isClosed, setIsClosed] = useState(true);
  const [s1Start, setS1Start] = useState("");
  const [s1End, setS1End] = useState("");
  const [s2Start, setS2Start] = useState("");
  const [s2End, setS2End] = useState("");
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingDate, setDeletingDate] = useState<string | null>(null);
  const [pendingRemove, setPendingRemove] = useState<HolidayOverride | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const session1Ok = sessionPairValid(s1Start, s1End);
  const session2Ok = sessionPairValid(s2Start, s2End);

  const resetForm = () => {
    setDate("");
    setIsClosed(true);
    setS1Start("");
    setS1End("");
    setS2Start("");
    setS2End("");
    setNote("");
    setError(null);
  };

  const handleAdd = async () => {
    if (!isRealCalendarDate(date)) {
      setError("Pick a valid date.");
      return;
    }
    if (date < localDateString()) {
      setError("Pick today or a future date.");
      return;
    }
    if (!session1Ok || !session2Ok) {
      setError("Fill in both the start and end time for a session, or clear both.");
      return;
    }
    if (!isClosed) {
      const problem = timingProblem(s1Start, s1End, false) ?? timingProblem(s2Start, s2End, false);
      if (problem) {
        setError(problem);
        return;
      }
    }
    setError(null);
    setIsSaving(true);
    try {
      const created = await operatingHoursApi.upsertHoliday({
        date,
        isClosed,
        session1Start: !isClosed ? s1Start || undefined : undefined,
        session1End: !isClosed ? s1End || undefined : undefined,
        session2Start: !isClosed ? s2Start || undefined : undefined,
        session2End: !isClosed ? s2End || undefined : undefined,
        note: note.trim() || undefined,
      });
      setHolidays((prev) => [...prev.filter((h) => h.date !== created.date), created].sort((a, b) => a.date.localeCompare(b.date)));
      void reload().catch(() => undefined);
      resetForm();
      setShowForm(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save this override, please try again");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (holidayDate: string) => {
    setPendingRemove(null);
    setRemoveError(null);
    setDeletingDate(holidayDate);
    try {
      await operatingHoursApi.removeHoliday(holidayDate.slice(0, 10));
      setHolidays((prev) => prev.filter((h) => h.date !== holidayDate));
      void reload().catch(() => undefined);
    } catch (err) {
      // Leave it in the list — the user can retry the delete.
      setRemoveError(err instanceof ApiError ? err.message : "Could not remove this holiday, please try again");
    } finally {
      setDeletingDate(null);
    }
  };

  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-900">Special hours</h3>
          <p className="text-xs text-slate-500 mt-0.5">One-off days with different opening hours. To close for several days, use Holiday mode above.</p>
        </div>
        <Button variant="outline" className="!py-2 !px-4 !text-xs" onClick={() => setShowForm((v) => !v)}>
          <Plus size={14} /> Add special hours
        </Button>
      </div>

      {showForm ? (
        <div className="rounded-2xl border border-slate-100 p-4 mb-4 flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Date">
              <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} min={localDateString()} />
            </Field>
            <Field label="Status">
              <div className="flex gap-2">
                <button
                  onClick={() => setIsClosed(true)}
                  className={`flex-1 rounded-xl px-3 py-3 text-xs font-bold transition-colors ${isClosed ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-500"}`}
                >
                  Closed all day
                </button>
                <button
                  onClick={() => setIsClosed(false)}
                  className={`flex-1 rounded-xl px-3 py-3 text-xs font-bold transition-colors ${!isClosed ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-500"}`}
                >
                  Custom hours
                </button>
              </div>
            </Field>
          </div>

          {!isClosed ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Session 1</p>
                <div className="flex items-center gap-2">
                  <TextInput type="time" aria-label="Holiday session 1 opens" value={s1Start} onChange={(e) => setS1Start(e.target.value)} />
                  <span className="text-slate-300 text-xs">to</span>
                  <TextInput type="time" aria-label="Holiday session 1 closes" value={s1End} onChange={(e) => setS1End(e.target.value)} />
                </div>
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-1.5">Session 2 (optional)</p>
                <div className="flex items-center gap-2">
                  <TextInput type="time" aria-label="Holiday session 2 opens" value={s2Start} onChange={(e) => setS2Start(e.target.value)} />
                  <span className="text-slate-300 text-xs">to</span>
                  <TextInput type="time" aria-label="Holiday session 2 closes" value={s2End} onChange={(e) => setS2End(e.target.value)} />
                </div>
              </div>
            </div>
          ) : null}

          <Field label="Note (optional)">
            <TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Closed for Diwali" />
          </Field>

          {error ? <p className="text-xs font-semibold text-red-600">{error}</p> : null}

          <div className="flex gap-3">
            <Button variant="ghost" onClick={() => { resetForm(); setShowForm(false); }}>
              Cancel
            </Button>
            <Button onClick={handleAdd} loading={isSaving}>
              Save override
            </Button>
          </div>
        </div>
      ) : null}

      {removeError ? <p className="text-xs font-semibold text-red-600 mb-3">{removeError}</p> : null}

      {holidays.length === 0 ? (
        <div className="flex flex-col items-center text-center py-10">
          <CalendarOff size={28} className="text-slate-300 mb-3" />
          <p className="text-sm text-slate-400">No upcoming special hours</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {holidays.map((h) => (
            <div key={h.id} className="flex items-center justify-between gap-3 border border-slate-100 rounded-xl px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold text-slate-800">
                    {formatHolidayDate(h.date)}
                  </p>
                  <Badge tone={h.isClosed ? "neutral" : "warning"}>{h.isClosed ? "Closed" : "Custom hours"}</Badge>
                </div>
                {!h.isClosed && h.session1Start ? (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {h.session1Start}–{h.session1End}
                    {h.session2Start ? `, ${h.session2Start}–${h.session2End}` : ""}
                  </p>
                ) : null}
                {h.note ? <p className="text-xs text-slate-400 mt-0.5">{h.note}</p> : null}
              </div>
              <button
                onClick={() => setPendingRemove(h)}
                disabled={deletingDate === h.date}
                className="w-8 h-8 rounded-lg bg-slate-100 text-slate-400 hover:bg-red-50 hover:text-red-600 flex items-center justify-center shrink-0 transition-colors disabled:opacity-50"
                aria-label={`Remove holiday ${h.date.slice(0, 10)}`}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={pendingRemove !== null}
        title="Remove this holiday?"
        description={pendingRemove ? `${formatHolidayDate(pendingRemove.date)} goes back to your regular weekly hours.` : undefined}
        confirmLabel="Remove"
        destructive
        onConfirm={() => pendingRemove && handleDelete(pendingRemove.date)}
        onCancel={() => setPendingRemove(null)}
      />
    </Card>
  );
}

function ClosuresSection({ closures, reload }: { closures: ClosureRange[]; reload: () => Promise<void> }) {
  const today = localDateString();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingRemove, setPendingRemove] = useState<ClosureRange | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const submit = async () => {
    if (!isRealCalendarDate(from) || !isRealCalendarDate(to)) return setError("Pick both dates.");
    if (from < today) return setError("The first closed day cannot be in the past.");
    if (to < from) return setError("The last closed day must be on or after the first.");
    setError(null);
    setIsSaving(true);
    try {
      await operatingHoursApi.createClosure({ from, to, message: message.trim() || undefined });
      await reload();
      setFrom("");
      setTo("");
      setMessage("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not schedule this closure, please try again");
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async () => {
    if (!pendingRemove) return;
    setIsRemoving(true);
    setRemoveError(null);
    try {
      await operatingHoursApi.removeClosure(pendingRemove.from, pendingRemove.to);
      await reload();
      setPendingRemove(null);
    } catch (err) {
      setRemoveError(err instanceof ApiError ? err.message : "Could not remove this closure, please try again");
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <Card className="mb-6" data-testid="closures-section">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
          <CalendarOff size={18} />
        </div>
        <div>
          <h3 className="text-base font-extrabold text-slate-900">Holiday mode</h3>
          <p className="text-xs text-slate-500 mt-0.5 max-w-xl">
            Closing for Diwali or a trip? Pick the dates. Customers see &quot;Closed until&quot; and cannot order; scheduled subscription deliveries in that range are skipped.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="First closed day">
          <TextInput type="date" value={from} min={today} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Last closed day">
          <TextInput type="date" value={to} min={from || today} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      <div className="mt-4">
        <Field label="Message for customers (optional)">
          <TextInput value={message} maxLength={200} onChange={(e) => setMessage(e.target.value)} placeholder="e.g. Closed for Diwali, back on the 15th!" />
        </Field>
      </div>
      {error ? <p role="alert" className="text-xs font-semibold text-red-600 mt-3">{error}</p> : null}
      <Button className="mt-4" onClick={submit} loading={isSaving} disabled={!from || !to}>
        Schedule closure
      </Button>

      <div className="mt-6">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide mb-2">Scheduled closures</p>
        {removeError ? <p role="alert" className="text-xs font-semibold text-red-600 mb-2">{removeError}</p> : null}
        {closures.length === 0 ? (
          <p className="text-sm text-slate-400">Nothing scheduled.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {closures.map((c) => (
              <div key={`${c.from}-${c.to}`} className="flex items-center justify-between gap-3 border border-slate-100 rounded-xl px-4 py-3" data-testid="closure-row">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-800">
                    {formatRange(c.from, c.to)} <span className="text-xs font-semibold text-slate-400">({c.days} {c.days === 1 ? "day" : "days"})</span>
                  </p>
                  {c.message ? <p className="text-xs text-slate-500 mt-0.5 break-words">{c.message}</p> : null}
                </div>
                <button
                  onClick={() => setPendingRemove(c)}
                  className="w-8 h-8 rounded-lg bg-slate-100 text-slate-400 hover:bg-red-50 hover:text-red-600 flex items-center justify-center shrink-0 transition-colors"
                  aria-label={`Cancel closure ${formatRange(c.from, c.to)}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingRemove !== null}
        title="Cancel this closure?"
        description={pendingRemove ? `${formatRange(pendingRemove.from, pendingRemove.to)} goes back to your regular hours. Subscription deliveries skipped for it are restored.` : undefined}
        confirmLabel="Cancel closure"
        destructive
        isLoading={isRemoving}
        onConfirm={remove}
        onCancel={() => setPendingRemove(null)}
      />
    </Card>
  );
}
