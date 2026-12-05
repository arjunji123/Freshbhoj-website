"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Briefcase, Check, Home, LocateFixed, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { addressesApi } from "../../../lib/commerceApi";
import type { Address, AddressLabel } from "../../../lib/commerceTypes";
import type { LatLng } from "../../partner/components/MapPicker";
import { Modal, Skeleton, btnGhost, btnPrimary, errMsg, inputCls, InlineError, Spinner } from "./ui";

// Leaflet touches `window` at import time: client-only (same pattern as /signup/details).
const MapPicker = dynamic(() => import("../../partner/components/MapPicker"), {
  ssr: false,
  loading: () => <div className="h-[260px] rounded-2xl bg-slate-100 animate-pulse" />,
});

const DEFAULT_LAT = 26.9124; // Jaipur, same default as the app
const DEFAULT_LNG = 75.7873;

const LABELS: Array<{ key: AddressLabel; label: string; Icon: typeof Home }> = [
  { key: "HOME", label: "Home", Icon: Home },
  { key: "WORK", label: "Work", Icon: Briefcase },
  { key: "OTHER", label: "Other", Icon: MapPin },
];

export function addressLine(a: Pick<Address, "line1" | "line2" | "locality" | "city" | "pincode">): string {
  return [a.line1, a.line2, a.locality, `${a.city} - ${a.pincode}`].filter(Boolean).join(", ");
}
export function addressTitle(a: Pick<Address, "label" | "customLabel">): string {
  return a.customLabel || a.label.charAt(0) + a.label.slice(1).toLowerCase();
}

async function reverseGeocode(lat: number, lon: number) {
  const params = new URLSearchParams({ format: "jsonv2", lat: String(lat), lon: String(lon), addressdetails: "1", zoom: "18" });
  const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, { headers: { "Accept-Language": "en-IN,en" } });
  if (!res.ok) return null;
  const data = await res.json();
  const a = data?.address ?? {};
  return {
    locality: (a.suburb ?? a.neighbourhood ?? a.city_district ?? a.village) as string | undefined,
    city: (a.city ?? a.town ?? a.county ?? a.village) as string | undefined,
    state: a.state as string | undefined,
    pincode: typeof a.postcode === "string" ? a.postcode.replace(/\D/g, "").slice(0, 6) : undefined,
  };
}

interface Props {
  value: string | null;
  onChange: (id: string | null) => void;
  /** Called with the loaded list (lets the parent know whether any address exists). */
  onLoaded?: (addresses: Address[]) => void;
}

export default function AddressPicker({ value, onChange, onLoaded }: Props) {
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);
  const [deleting, setDeleting] = useState<Address | null>(null);
  const [delBusy, setDelBusy] = useState(false);
  const [delError, setDelError] = useState<string | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const load = useCallback(async () => {
    setError(null);
    try {
      const list = await addressesApi.list();
      setAddresses(list);
      onLoaded?.(list);
      if (!list.some((a) => a.id === valueRef.current)) onChange((list.find((a) => a.isDefault) ?? list[0])?.id ?? null);
    } catch (e) {
      setError(errMsg(e, "Could not load your addresses."));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (error)
    return (
      <div role="alert" className="rounded-2xl bg-red-50 text-red-700 p-4 text-sm font-semibold flex items-center justify-between gap-3">
        {error}
        <button type="button" onClick={() => void load()} className="underline">
          Retry
        </button>
      </div>
    );

  if (!addresses) return <Skeleton className="h-24" />;

  return (
    <div>
      {addresses.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-200 p-6 text-center">
          <p className="font-bold">No saved address yet</p>
          <p className="text-sm text-slate-500 mt-1">Add where you want your food delivered.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Delivery address">
          {addresses.map((a) => {
            const selected = a.id === value;
            const Icon = a.label === "WORK" ? Briefcase : a.label === "HOME" ? Home : MapPin;
            return (
              <li key={a.id} className={`flex flex-col rounded-xl transition-all ${selected ? "bg-[#F2FBF6] ring-2 ring-[#12865F]" : "bg-white ring-1 ring-slate-200 hover:ring-slate-300"}`}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChange(a.id)}
                  className="w-full flex-1 text-left rounded-xl p-4 pb-2 flex gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]"
                >
                  <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${selected ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-500"}`}><Icon size={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-extrabold">
                      {addressTitle(a)}
                      {a.isDefault ? <span className="text-[10px] uppercase tracking-wide bg-slate-100 rounded-full px-2 py-0.5 text-slate-500">Default</span> : null}
                      {selected ? <Check size={18} className="ml-auto text-[#12865F]" /> : null}
                    </span>
                    <span className="block mt-1 text-sm text-slate-600 font-medium leading-snug">{addressLine(a)}</span>
                    {a.receiverName || a.receiverPhone ? (
                      <span className="block mt-1 text-xs text-slate-400 font-semibold">{[a.receiverName, a.receiverPhone].filter(Boolean).join(" · ")}</span>
                    ) : null}
                  </span>
                </button>
                <div className="flex items-center gap-1 px-3 pb-2.5 pl-[68px]">
                  <button type="button" onClick={() => setEditing(a)} aria-label={`Edit ${addressTitle(a)} address`} className="inline-flex items-center gap-1 h-8 px-2.5 rounded-full text-xs font-bold text-slate-500 hover:bg-slate-100"><Pencil size={13} /> Edit</button>
                  <button type="button" onClick={() => { setDelError(null); setDeleting(a); }} aria-label={`Delete ${addressTitle(a)} address`} className="inline-flex items-center gap-1 h-8 px-2.5 rounded-full text-xs font-bold text-slate-500 hover:text-red-600 hover:bg-red-50"><Trash2 size={13} /> Delete</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" onClick={() => setAdding(true)} className={`${btnGhost} mt-4`}>
        <Plus size={16} /> Add new address
      </button>
      <AddressFormModal
        open={adding}
        onClose={() => setAdding(false)}
        isFirst={addresses.length === 0}
        onCreated={(a) => {
          setAddresses((cur) => [...(cur ?? []), a]);
          onChange(a.id);
          setAdding(false);
          onLoaded?.([...addresses, a]);
        }}
      />
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit delivery address" wide>
        {editing ? (
          <AddressForm
            key={editing.id}
            existing={editing}
            isFirst={false}
            onCancel={() => setEditing(null)}
            onCreated={(a) => {
              const next = addresses.map((x) => (x.id === a.id ? a : x));
              setAddresses(next);
              onLoaded?.(next);
              setEditing(null);
            }}
          />
        ) : null}
      </Modal>
      <Modal open={Boolean(deleting)} onClose={() => (delBusy ? undefined : setDeleting(null))} title="Delete this address?">
        {deleting ? (
          <>
            <p className="text-slate-600">{addressTitle(deleting)}: {addressLine(deleting)}</p>
            <InlineError>{delError}</InlineError>
            <div className="flex justify-end gap-3 mt-6">
              <button type="button" className={btnGhost} onClick={() => setDeleting(null)}>Keep it</button>
              <button
                type="button"
                disabled={delBusy}
                onClick={async () => {
                  setDelBusy(true);
                  setDelError(null);
                  try {
                    await addressesApi.remove(deleting.id);
                    setDeleting(null);
                    await load();
                  } catch (e) {
                    setDelError(errMsg(e, "Could not delete the address."));
                  } finally {
                    setDelBusy(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-red-600 text-white font-extrabold hover:bg-red-700 disabled:opacity-60"
              >
                {delBusy ? <Spinner /> : null} Delete
              </button>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}

function AddressFormModal({ open, onClose, onCreated, isFirst }: { open: boolean; onClose: () => void; onCreated: (a: Address) => void; isFirst: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title="Add delivery address" wide>
      {open ? <AddressForm onCreated={onCreated} isFirst={isFirst} onCancel={onClose} /> : null}
    </Modal>
  );
}

function AddressForm({ onCreated, onCancel, isFirst, existing }: { onCreated: (a: Address) => void; onCancel: () => void; isFirst: boolean; existing?: Address }) {
  const [label, setLabel] = useState<AddressLabel>(existing?.label ?? "HOME");
  const [line1, setLine1] = useState(existing?.line1 ?? "");
  const [line2, setLine2] = useState(existing?.line2 ?? "");
  const [landmark, setLandmark] = useState(existing?.landmark ?? "");
  const [locality, setLocality] = useState(existing?.locality ?? "");
  const [city, setCity] = useState(existing?.city ?? "");
  const [state, setState] = useState(existing?.state ?? "");
  const [pincode, setPincode] = useState(existing?.pincode ?? "");
  const [receiverName, setReceiverName] = useState(existing?.receiverName ?? "");
  const [receiverPhone, setReceiverPhone] = useState(existing?.receiverPhone ?? "");
  const [coords, setCoords] = useState<LatLng>({ latitude: existing?.latitude ?? DEFAULT_LAT, longitude: existing?.longitude ?? DEFAULT_LNG });
  const [pinned, setPinned] = useState(existing?.latitude != null && existing?.longitude != null);
  const [mapKey, setMapKey] = useState(0);
  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const geocode = useCallback(async (lat: number, lon: number) => {
    setGeocoding(true);
    try {
      const g = await reverseGeocode(lat, lon);
      if (!g) return;
      if (g.locality) setLocality(g.locality);
      if (g.city) setCity(g.city);
      if (g.state) setState(g.state);
      if (g.pincode) setPincode(g.pincode);
    } catch {
      /* best effort, fields stay editable */
    } finally {
      setGeocoding(false);
    }
  }, []);

  const onMoveEnd = useCallback(
    (c: LatLng) => {
      setCoords(c);
      setPinned(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void geocode(c.latitude, c.longitude), 600);
    },
    [geocode],
  );

  const useMyLocation = () => {
    setSubmitError(null);
    if (!navigator.geolocation) return setSubmitError("Your browser can't share its location. Move the map to your area instead.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setPinned(true);
        setMapKey((k) => k + 1);
        void geocode(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setLocating(false);
        setSubmitError("We couldn't get your location. Allow location access, or move the map to your area.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (line1.trim().length < 5) next.line1 = "Enter at least 5 characters (house / flat / street)";
    if (!/^\d{6}$/.test(pincode)) next.pincode = "Pincode must be 6 digits";
    if (receiverPhone && !/^[6-9]\d{9}$/.test(receiverPhone)) next.receiverPhone = "Enter a valid 10-digit number";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const save = async () => {
    setSubmitError(null);
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        label,
        line1: line1.trim(),
        line2: line2.trim() || undefined,
        landmark: landmark.trim() || undefined,
        locality: locality.trim() || undefined,
        city: city.trim() || undefined,
        state: state.trim() || undefined,
        pincode,
        receiverName: receiverName.trim() || undefined,
        receiverPhone: receiverPhone.trim() || undefined,
        latitude: pinned ? coords.latitude : undefined,
        longitude: pinned ? coords.longitude : undefined,
      };
      const created = existing
        ? await addressesApi.update(existing.id, payload)
        : await addressesApi.create({ ...payload, isDefault: isFirst || undefined });
      onCreated(created);
    } catch (e) {
      setSubmitError(errMsg(e, "Could not save the address."));
      setSaving(false);
    }
  };

  const field = (id: string, labelText: string, value: string, set: (v: string) => void, opts: { placeholder?: string; err?: string; inputMode?: "numeric" | "tel"; max?: number } = {}) => (
    <div>
      <label htmlFor={id} className="block text-sm font-bold text-slate-700 mb-1.5">{labelText}</label>
      <input
        id={id}
        value={value}
        onChange={(e) => set(opts.inputMode ? e.target.value.replace(/\D/g, "").slice(0, opts.max) : e.target.value)}
        inputMode={opts.inputMode}
        placeholder={opts.placeholder}
        aria-invalid={Boolean(opts.err)}
        className={`${inputCls} ${opts.err ? "!border-red-400" : ""}`}
      />
      {opts.err ? <InlineError>{opts.err}</InlineError> : null}
    </div>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <button type="button" onClick={useMyLocation} disabled={locating} className="inline-flex items-center gap-2 h-11 px-4 rounded-full bg-[#EEFBF4] text-[#0C4A38] text-sm font-bold hover:bg-[#dff6ea] disabled:opacity-60 mb-3">
          <LocateFixed size={17} className={locating ? "animate-pulse" : ""} /> {locating ? "Locating…" : "Use my current location"}
        </button>
        <MapPicker key={mapKey} latitude={coords.latitude} longitude={coords.longitude} onMoveEnd={onMoveEnd} />
        <p className="text-xs text-slate-400 mt-2">{geocoding ? "Looking up the area…" : "Drag the map so the pin sits on your delivery spot."}</p>
      </div>
      <div className="grid gap-3">
        <div className="flex gap-2" role="radiogroup" aria-label="Address type">
          {LABELS.map(({ key, label: l, Icon }) => (
            <button key={key} type="button" role="radio" aria-checked={label === key} onClick={() => setLabel(key)} className={`flex-1 h-11 rounded-full border-2 text-sm font-bold inline-flex items-center justify-center gap-1.5 ${label === key ? "border-[#12865F] bg-[#EEFBF4] text-[#0C4A38]" : "border-slate-200 text-slate-500"}`}>
              <Icon size={15} /> {l}
            </button>
          ))}
        </div>
        {field("ad-line1", "House / flat / street", line1, setLine1, { placeholder: "e.g. 12, Green Park Apartments", err: errors.line1 })}
        {field("ad-line2", "Area / building (optional)", line2, setLine2)}
        {field("ad-landmark", "Landmark (optional)", landmark, setLandmark)}
        <div className="grid grid-cols-2 gap-3">
          {field("ad-locality", "Locality", locality, setLocality)}
          {field("ad-pincode", "Pincode", pincode, setPincode, { inputMode: "numeric", max: 6, err: errors.pincode })}
          {field("ad-city", "City", city, setCity)}
          {field("ad-state", "State", state, setState)}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field("ad-rname", "Receiver name (optional)", receiverName, setReceiverName)}
          {field("ad-rphone", "Receiver phone (optional)", receiverPhone, setReceiverPhone, { inputMode: "tel", max: 10, err: errors.receiverPhone })}
        </div>
        <InlineError>{submitError}</InlineError>
        <div className="flex gap-3 justify-end mt-2">
          <button type="button" onClick={onCancel} className={btnGhost}>Cancel</button>
          <button type="button" onClick={() => void save()} disabled={saving} className={btnPrimary}>
            {saving ? <Spinner /> : null} {existing ? "Save changes" : "Save address"}
          </button>
        </div>
      </div>
    </div>
  );
}
