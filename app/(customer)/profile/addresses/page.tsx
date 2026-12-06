"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Briefcase, Home, LocateFixed, MapPin, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { addressesApi } from "../../../../lib/accountApi";
import type { Address, AddressInput, AddressLabel } from "../../../../lib/accountTypes";
import type { LatLng } from "../../../partner/components/MapPicker";
import { Card, EmptyState, ErrorState, Field, GhostBtn, PageHeader, PrimaryBtn, SkeletonList, errMsg, inputCls, useLoad, useTapConfirm, useToast } from "../../_account/ui";

const MapPicker = dynamic(() => import("../../../partner/components/MapPicker"), {
  ssr: false,
  loading: () => <div className="h-[260px] rounded-2xl bg-slate-100 animate-pulse" />,
});

const DEFAULT_LAT = 26.9124; // Jaipur, same default as the app
const DEFAULT_LNG = 75.7873;
const LABELS: Array<{ key: AddressLabel; label: string; icon: typeof Home }> = [
  { key: "HOME", label: "Home", icon: Home },
  { key: "WORK", label: "Work", icon: Briefcase },
  { key: "OTHER", label: "Other", icon: MapPin },
];

interface Geo { locality?: string; city?: string; state?: string; pincode?: string }

async function reverseGeocode(lat: number, lon: number): Promise<Geo | null> {
  const params = new URLSearchParams({ format: "jsonv2", lat: String(lat), lon: String(lon), addressdetails: "1", zoom: "18" });
  const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, { headers: { "Accept-Language": "en-IN,en" } });
  if (!res.ok) return null;
  const a = (await res.json())?.address ?? {};
  return {
    locality: a.suburb ?? a.neighbourhood ?? a.city_district ?? a.quarter,
    city: a.city ?? a.town ?? a.county ?? a.village,
    state: a.state,
    pincode: typeof a.postcode === "string" ? a.postcode.replace(/\D/g, "").slice(0, 6) : undefined,
  };
}

export default function AddressesPage() {
  const list = useLoad(() => addressesApi.list(), []);
  const [editing, setEditing] = useState<Address | "new" | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const toast = useToast();
  const confirm = useTapConfirm();

  const act = async (id: string, fn: () => Promise<unknown>, done: string) => {
    setBusyId(id);
    try {
      await fn();
      toast.show(done);
      list.reload();
    } catch (err) {
      toast.show(errMsg(err));
    } finally {
      setBusyId(null);
    }
  };

  const remove = (a: Address) => {
    if (confirm.tap(a.id)) void act(a.id, () => addressesApi.remove(a.id), "Address deleted");
  };

  const items = list.data ?? [];
  return (
    <div className="fb-rise max-w-5xl mx-auto">
      <PageHeader
        title="Saved addresses"
        subtitle="Pick where your food should arrive."
        back="/profile"
        action={items.length > 0 ? <PrimaryBtn onClick={() => setEditing("new")} className="shrink-0"><Plus size={18} /> Add address</PrimaryBtn> : undefined}
      />
      {list.loading ? <SkeletonList rows={3} /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : items.length === 0 ? (
        <div>
          <EmptyState icon={MapPin} title="No saved addresses yet" text="Add your home or office so checkout takes a single tap." />
          <div className="flex justify-center mt-5"><PrimaryBtn onClick={() => setEditing("new")}><Plus size={18} /> Add your first address</PrimaryBtn></div>
        </div>
      ) : (
        <ul className="grid lg:grid-cols-2 gap-4">
          {items.map((a) => {
            const Icon = LABELS.find((l) => l.key === a.label)?.icon ?? MapPin;
            return (
              <li key={a.id}>
                <Card className={`p-5 h-full flex flex-col ${a.isDefault ? "!border-[#12865F]/50 ring-2 ring-[#12865F]/10" : ""}`}>
                  <div className="flex items-start gap-4">
                    <span className="w-11 h-11 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center shrink-0"><Icon size={20} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold text-[#0D1B1E] flex items-center gap-2 flex-wrap">
                        {a.customLabel || LABELS.find((l) => l.key === a.label)?.label}
                        {a.isDefault ? <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#12865F] text-white">Default</span> : null}
                      </p>
                      <p className="text-slate-600 mt-1 text-sm leading-relaxed">
                        {[a.line1, a.line2, a.landmark, a.locality].filter(Boolean).join(", ")}<br />{a.city}{a.state ? `, ${a.state}` : ""} {a.pincode}
                      </p>
                      {a.receiverName || a.receiverPhone ? <p className="text-xs text-slate-400 mt-1">{[a.receiverName, a.receiverPhone].filter(Boolean).join(" · ")}</p> : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-4 pt-4 border-t border-slate-100 flex-wrap">
                    {!a.isDefault ? (
                      <button type="button" disabled={busyId === a.id} onClick={() => void act(a.id, () => addressesApi.setDefault(a.id), "Default address updated")} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[#EEFBF4] text-[#0C4A38] text-sm font-bold hover:bg-[#dff6ea] disabled:opacity-60 transition-colors"><Star size={15} /> Make default</button>
                    ) : null}
                    <button type="button" onClick={() => setEditing(a)} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 transition-colors"><Pencil size={15} /> Edit</button>
                    <button type="button" disabled={busyId === a.id} onClick={() => remove(a)} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full text-red-600 text-sm font-bold hover:bg-red-50 disabled:opacity-60 transition-colors ml-auto"><Trash2 size={15} /> {confirm.armed === a.id ? "Tap again to delete" : "Delete"}</button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {editing ? (
        <AddressDialog
          existing={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(msg) => { setEditing(null); toast.show(msg); list.reload(); }}
        />
      ) : null}
      {toast.node}
    </div>
  );
}

function AddressDialog({ existing, onClose, onSaved }: { existing: Address | null; onClose: () => void; onSaved: (msg: string) => void }) {
  const [label, setLabel] = useState<AddressLabel>(existing?.label ?? "HOME");
  const [line1, setLine1] = useState(existing?.line1 ?? "");
  const [line2, setLine2] = useState(existing?.line2 ?? "");
  const [landmark, setLandmark] = useState(existing?.landmark ?? "");
  const [locality, setLocality] = useState(existing?.locality ?? "");
  const [pincode, setPincode] = useState(existing?.pincode ?? "");
  const [city, setCity] = useState(existing?.city ?? "");
  const [state, setState] = useState(existing?.state ?? "");
  const [receiverName, setReceiverName] = useState(existing?.receiverName ?? "");
  const [receiverPhone, setReceiverPhone] = useState(existing?.receiverPhone ?? "");
  const [coords, setCoords] = useState<LatLng | null>(existing?.latitude != null && existing?.longitude != null ? { latitude: existing.latitude, longitude: existing.longitude } : null);
  const [mapKey, setMapKey] = useState(0);
  const [startAt, setStartAt] = useState<LatLng>({ latitude: existing?.latitude ?? DEFAULT_LAT, longitude: existing?.longitude ?? DEFAULT_LNG });
  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeRef.current(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; if (timer.current) clearTimeout(timer.current); };
  }, []);

  const geocode = useCallback(async (lat: number, lon: number) => {
    setGeocoding(true);
    try {
      const g = await reverseGeocode(lat, lon);
      if (!g) return;
      if (g.locality) setLocality(g.locality);
      if (g.city) setCity(g.city);
      if (g.state) setState(g.state);
      if (g.pincode) setPincode(g.pincode);
    } catch { /* best effort */ } finally { setGeocoding(false); }
  }, []);

  const onMoveEnd = useCallback((c: LatLng) => {
    setCoords(c);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void geocode(c.latitude, c.longitude), 600);
  }, [geocode]);

  const locate = () => {
    setError(null);
    if (!navigator.geolocation) return setError("Your browser can't share its location. Move the map instead.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const c = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        setStartAt(c); setCoords(c); setMapKey((k) => k + 1);
        void geocode(c.latitude, c.longitude);
      },
      () => { setLocating(false); setError("We couldn't get your location. Allow location access, or move the map."); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const save = async () => {
    const next: Record<string, string> = {};
    if (line1.trim().length < 5) next.line1 = "Enter at least 5 characters.";
    if (!/^\d{6}$/.test(pincode)) next.pincode = "Pincode must be 6 digits.";
    if (receiverPhone && !/^[6-9]\d{9}$/.test(receiverPhone)) next.receiverPhone = "Enter a valid 10-digit number.";
    setErrors(next);
    if (Object.keys(next).length) return;
    const payload: AddressInput = {
      label,
      line1: line1.trim(),
      line2: line2.trim() || undefined,
      landmark: landmark.trim() || undefined,
      locality: locality.trim() || undefined,
      pincode,
      city: city.trim() || undefined,
      state: state.trim() || undefined,
      receiverName: receiverName.trim() || undefined,
      receiverPhone: receiverPhone.trim() || undefined,
      latitude: coords?.latitude,
      longitude: coords?.longitude,
    };
    setSaving(true);
    setError(null);
    try {
      if (existing) await addressesApi.update(existing.id, payload);
      else await addressesApi.create(payload);
      onSaved(existing ? "Address updated" : "Address saved");
    } catch (err) {
      setError(errMsg(err, "Could not save the address. Try again."));
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={existing ? "Edit address" : "Add address"} className="fb-rise bg-white w-full sm:max-w-3xl max-h-[94vh] overflow-y-auto rounded-t-[2rem] sm:rounded-[2rem] outline-none">
        <div className="sticky top-0 z-10 bg-white flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-xl font-extrabold text-[#0D1B1E]">{existing ? "Edit address" : "Add address"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="w-10 h-10 rounded-full hover:bg-slate-100 flex items-center justify-center"><X size={20} /></button>
        </div>
        <div className="p-6 flex flex-col gap-5">
          <button type="button" onClick={locate} disabled={locating} className="self-start inline-flex items-center gap-2 h-11 px-4 rounded-full bg-[#EEFBF4] text-[#0C4A38] text-sm font-bold hover:bg-[#dff6ea] disabled:opacity-60 transition-colors">
            <LocateFixed size={17} className={locating ? "animate-pulse" : ""} /> {locating ? "Locating…" : "Use my current location"}
          </button>
          <MapPicker key={mapKey} latitude={startAt.latitude} longitude={startAt.longitude} onMoveEnd={onMoveEnd} />
          <p className="text-xs text-slate-400 -mt-3">{geocoding ? "Looking up the area…" : "Drag the map so the pin sits on your delivery spot."}</p>

          <div>
            <span className="block text-sm font-bold text-slate-700 mb-2">Save as</span>
            <div className="flex gap-2" role="radiogroup" aria-label="Address type">
              {LABELS.map((l) => (
                <button key={l.key} type="button" role="radio" aria-checked={label === l.key} onClick={() => setLabel(l.key)} className={`inline-flex items-center gap-2 h-11 px-5 rounded-full text-sm font-bold border-2 transition-colors ${label === l.key ? "bg-[#12865F] border-[#12865F] text-white" : "bg-white border-slate-200 text-slate-700 hover:border-[#12865F]"}`}>
                  <l.icon size={16} /> {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <Field id="ad-line1" label="Flat / House / Building" error={errors.line1}><input id="ad-line1" value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="Flat 402, Green Valley Apartments" className={inputCls} /></Field>
            <Field id="ad-line2" label="Street / Area"><input id="ad-line2" value={line2} onChange={(e) => setLine2(e.target.value)} placeholder="Sector 2, Main Road" className={inputCls} /></Field>
            <Field id="ad-landmark" label="Landmark (optional)"><input id="ad-landmark" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Opposite Central Park" className={inputCls} /></Field>
            <Field id="ad-locality" label="Locality"><input id="ad-locality" value={locality} onChange={(e) => setLocality(e.target.value)} placeholder="Malviya Nagar" className={inputCls} /></Field>
            <Field id="ad-city" label="City"><input id="ad-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Jaipur" className={inputCls} /></Field>
            <Field id="ad-state" label="State"><input id="ad-state" value={state} onChange={(e) => setState(e.target.value)} placeholder="Rajasthan" className={inputCls} /></Field>
            <Field id="ad-pin" label="Pincode" error={errors.pincode}><input id="ad-pin" inputMode="numeric" value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="302017" className={inputCls} /></Field>
          </div>

          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 mb-3">Receiver (optional)</p>
            <div className="grid sm:grid-cols-2 gap-5">
              <Field id="ad-rname" label="Name"><input id="ad-rname" value={receiverName} onChange={(e) => setReceiverName(e.target.value)} placeholder="Who should we hand it to?" className={inputCls} /></Field>
              <Field id="ad-rphone" label="Phone" error={errors.receiverPhone}><input id="ad-rphone" inputMode="numeric" value={receiverPhone} onChange={(e) => setReceiverPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="9876543210" className={inputCls} /></Field>
            </div>
          </div>

          {error ? <p role="alert" className="text-sm font-semibold text-red-600">{error}</p> : null}
          <div className="flex gap-3 justify-end">
            <GhostBtn onClick={onClose}>Cancel</GhostBtn>
            <PrimaryBtn onClick={() => void save()} disabled={saving}>{saving ? "Saving…" : existing ? "Save changes" : "Save address"}</PrimaryBtn>
          </div>
        </div>
      </div>
    </div>
  );
}
