"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Gift, LocateFixed, MapPin, PartyPopper, UserRound } from "lucide-react";
import BrandLogo from "../../Components/BrandLogo";
import { PrimaryButton } from "../../Components/auth/ui";
import { PENDING_REFERRAL_KEY } from "../../Components/auth/SignUpFlow";
import { authErrorMessage } from "../../Components/auth/authFlow";
import RequireCustomer from "../../../lib/RequireCustomer";
import { useCustomerAuth } from "../../../lib/CustomerAuthProvider";
import { customerProfileApi } from "../../../lib/customerApi";
import type { LatLng } from "../../partner/components/MapPicker";

// Leaflet touches `window` at import time: client-only.
const MapPicker = dynamic(() => import("../../partner/components/MapPicker"), {
  ssr: false,
  loading: () => <div className="h-[260px] rounded-2xl bg-slate-100 animate-pulse" />,
});

const DEFAULT_LATITUDE = 26.9124; // Jaipur, same default as the app
const DEFAULT_LONGITUDE = 75.7873;
const STEPS = ["Your details", "Referral", "Location"] as const;

interface Geo {
  display: string;
  city?: string;
  state?: string;
  pincode?: string;
}

async function reverseGeocode(lat: number, lon: number): Promise<Geo | null> {
  const params = new URLSearchParams({ format: "jsonv2", lat: String(lat), lon: String(lon), addressdetails: "1", zoom: "18" });
  const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, { headers: { "Accept-Language": "en-IN,en" } });
  if (!res.ok) return null;
  const data = await res.json();
  const a = data?.address ?? {};
  return {
    display: data?.display_name ?? "",
    city: a.city ?? a.town ?? a.city_district ?? a.county ?? a.village,
    state: a.state,
    pincode: typeof a.postcode === "string" ? a.postcode.replace(/\D/g, "").slice(0, 6) : undefined,
  };
}

const inputCls =
  "w-full rounded-2xl bg-white border-2 border-slate-200 px-4 py-3.5 text-base font-semibold outline-none transition-all focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10 placeholder:text-slate-300 placeholder:font-medium";

export default function DetailsWizard() {
  return (
    <RequireCustomer allowPending>
      <Wizard />
    </RequireCustomer>
  );
}

function Wizard() {
  const router = useRouter();
  const { user, setUser, refreshUser } = useCustomerAuth();
  const [step, setStep] = useState(0);

  const finish = async () => {
    await refreshUser();
    router.replace("/explore");
  };

  return (
    <div className="min-h-screen bg-[#F3F8F8]">
      <div className="bg-[linear-gradient(160deg,#2BBE82_0%,#12865F_45%,#0C4A38_100%)] text-white px-6 pt-7 pb-28">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <Link href="/" aria-label="FreshBhoj home"><BrandLogo variant="white" className="w-[140px]" /></Link>
          <span className="text-sm font-semibold text-white/80">Step {step + 1} of {STEPS.length}</span>
        </div>
        <div className="max-w-2xl mx-auto mt-8 fb-rise">
          <h1 className="text-3xl md:text-4xl font-extrabold">Almost there{user?.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}</h1>
          <p className="text-white/80 mt-2">A few quick details so we can show you kitchens near you.</p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 -mt-16 pb-16">
        <ol className="flex items-center gap-2 mb-4 px-2" aria-label="Progress">
          {STEPS.map((label, i) => (
            <li key={label} className="flex items-center gap-2 flex-1 last:flex-none" aria-current={i === step ? "step" : undefined}>
              <span className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${i <= step ? "bg-white text-[#12865F] shadow-md" : "bg-white/40 text-white"}`}>
                {i < step ? <Check size={15} /> : i + 1}
              </span>
              <span className={`hidden sm:block text-sm font-bold ${i === step ? "text-[#0D1B1E]" : "text-slate-400"}`}>{label}</span>
              {i < STEPS.length - 1 ? <span className={`flex-1 h-0.5 rounded-full ${i < step ? "bg-[#12865F]" : "bg-slate-200"}`} /> : null}
            </li>
          ))}
        </ol>

        <div key={step} className="fb-rise rounded-[2rem] bg-white p-6 sm:p-8 shadow-[0_30px_80px_-30px_rgba(12,74,56,0.35)]">
          {step === 0 ? (
            <DetailsStep
              initialName={user?.fullName ?? ""}
              initialEmail={user?.email ?? ""}
              onSaved={(u) => {
                setUser(u);
                setStep(1);
              }}
            />
          ) : null}
          {step === 1 ? <ReferralStep onBack={() => setStep(0)} onNext={() => setStep(2)} /> : null}
          {step === 2 ? <LocationStep onBack={() => setStep(1)} onDone={finish} /> : null}
        </div>
      </div>
    </div>
  );
}

function StepHeader({ icon: Icon, title, text }: { icon: typeof UserRound; title: string; text: string }) {
  return (
    <div className="mb-6">
      <span className="w-12 h-12 rounded-2xl bg-[#12865F]/10 text-[#12865F] flex items-center justify-center mb-4"><Icon size={24} /></span>
      <h2 className="text-2xl font-extrabold text-[#0D1B1E]">{title}</h2>
      <p className="text-slate-500 mt-1">{text}</p>
    </div>
  );
}

function ErrorLine({ id, message }: { id: string; message: string | null }) {
  return (
    <p id={id} role="alert" aria-live="polite" className={message ? "text-sm font-semibold text-red-600" : "sr-only"}>
      {message ?? ""}
    </p>
  );
}

// ── Step 1: personal details (POST /customer/profile/complete) ──────────

function DetailsStep({ initialName, initialEmail, onSaved }: { initialName: string; initialEmail: string; onSaved: (u: Awaited<ReturnType<typeof customerProfileApi.complete>>) => void }) {
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const nameOk = name.trim().length >= 2;
  const emailOk = !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const submit = async () => {
    if (!nameOk) return setError("Please enter your name");
    if (!emailOk) return setError("Enter a valid email address, or leave it blank");
    setError(null);
    setSaving(true);
    try {
      onSaved(await customerProfileApi.complete({ fullName: name.trim(), email: email.trim() || undefined }));
    } catch (err) {
      setError(authErrorMessage(err, "Could not save your details. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex flex-col gap-5">
      <StepHeader icon={UserRound} title="Personal details" text="Tell us what to call you." />
      <div>
        <label htmlFor="pd-name" className="block text-sm font-bold text-slate-700 mb-2">Full name</label>
        <input id="pd-name" value={name} onChange={(e) => { setName(e.target.value); setError(null); }} autoComplete="name" autoFocus maxLength={80} placeholder="Your name" className={inputCls} aria-describedby="pd-error" />
      </div>
      <div>
        <label htmlFor="pd-email" className="block text-sm font-bold text-slate-700 mb-2">Email <span className="font-medium text-slate-400">(optional)</span></label>
        <input id="pd-email" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} autoComplete="email" placeholder="you@example.com" className={inputCls} aria-describedby="pd-error" />
      </div>
      <ErrorLine id="pd-error" message={error} />
      <PrimaryButton type="submit" loading={saving} disabled={!name.trim()}>
        Save and continue <ArrowRight size={18} />
      </PrimaryButton>
    </form>
  );
}

// ── Step 2: optional referral (POST /referral/redeem) ───────────────────

function ReferralStep({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [coins, setCoins] = useState<number | null>(null);

  useEffect(() => {
    try {
      const pending = window.sessionStorage.getItem(PENDING_REFERRAL_KEY);
      if (pending) {
        setCode(pending);
        window.sessionStorage.removeItem(PENDING_REFERRAL_KEY);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const apply = async () => {
    if (!code.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const res = await customerProfileApi.redeemReferral(code.trim());
      setCoins(res.coinsEarned);
      setTimeout(onNext, 1300);
    } catch (err) {
      setError(authErrorMessage(err, "Could not apply that code."));
    } finally {
      setBusy(false);
    }
  };

  if (coins !== null) {
    return (
      <div className="text-center py-8" role="status">
        <span className="w-16 h-16 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center mx-auto mb-4"><PartyPopper size={30} /></span>
        <h2 className="text-2xl font-extrabold text-[#0D1B1E]">+{coins} FreshBhoj Coins!</h2>
        <p className="text-slate-500 mt-1">Added to your account. On to the last step…</p>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void apply(); }} className="flex flex-col gap-5">
      <StepHeader icon={Gift} title="Got a referral code?" text="Enter a friend's code and you both get FreshBhoj Coins. Totally optional." />
      <div>
        <label htmlFor="ref-code" className="block text-sm font-bold text-slate-700 mb-2">Referral code</label>
        <input id="ref-code" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")); setError(null); }} maxLength={12} autoCapitalize="characters" autoCorrect="off" autoFocus placeholder="Enter code" className={`${inputCls} tracking-widest uppercase`} aria-describedby="ref-error" />
      </div>
      <ErrorLine id="ref-error" message={error} />
      <PrimaryButton type="submit" loading={busy} disabled={!code.trim()}>Apply code</PrimaryButton>
      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#12865F]"><ArrowLeft size={15} /> Back</button>
        <button type="button" onClick={onNext} className="text-sm font-bold text-[#12865F] hover:underline">Skip for now</button>
      </div>
    </form>
  );
}

// ── Step 3: delivery location (PATCH /customer/profile/location) ────────

function LocationStep({ onBack, onDone }: { onBack: () => void; onDone: () => Promise<void> }) {
  const [latitude, setLatitude] = useState(DEFAULT_LATITUDE);
  const [longitude, setLongitude] = useState(DEFAULT_LONGITUDE);
  const [pinned, setPinned] = useState(false);
  const [mapKey, setMapKey] = useState(0);
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const geocode = useCallback(async (lat: number, lon: number) => {
    setGeocoding(true);
    try {
      const g = await reverseGeocode(lat, lon);
      if (!g) return;
      if (g.display) setAddress(g.display);
      if (g.city) setCity(g.city);
      if (g.state) setState(g.state);
      if (g.pincode) setPincode(g.pincode);
    } catch {
      /* best effort: fields stay editable */
    } finally {
      setGeocoding(false);
    }
  }, []);

  const onMoveEnd = useCallback(
    ({ latitude: lat, longitude: lon }: LatLng) => {
      setLatitude(lat);
      setLongitude(lon);
      setPinned(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void geocode(lat, lon), 600);
    },
    [geocode],
  );

  const useMyLocation = () => {
    setError(null);
    if (!navigator.geolocation) return setError("Your browser can't share its location. Move the map to your area instead.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
        setPinned(true);
        setMapKey((k) => k + 1);
        void geocode(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setLocating(false);
        setError("We couldn't get your location. Allow location access, or move the map to your area.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      await customerProfileApi.updateLocation({
        latitude,
        longitude,
        address: address.trim() || "Pinned location",
        city: city.trim() || undefined,
        state: state.trim() || undefined,
        pincode: /^\d{6}$/.test(pincode) ? pincode : undefined,
      });
      await onDone();
    } catch (err) {
      setError(authErrorMessage(err, "Could not save your location. Try again."));
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <StepHeader icon={MapPin} title="Where should we deliver?" text="Pin your area to see kitchens near you." />
      <button type="button" onClick={useMyLocation} disabled={locating} className="self-start inline-flex items-center gap-2 h-11 px-4 rounded-full bg-[#EEFBF4] text-[#0C4A38] text-sm font-bold hover:bg-[#dff6ea] disabled:opacity-60 transition-colors">
        <LocateFixed size={17} className={locating ? "animate-pulse" : ""} /> {locating ? "Locating…" : "Use my current location"}
      </button>
      <MapPicker key={mapKey} latitude={latitude} longitude={longitude} onMoveEnd={onMoveEnd} />
      <p className="text-xs text-slate-400 -mt-2">{geocoding ? "Looking up address…" : "Drag the map so the pin sits on your delivery spot."}</p>
      <div>
        <label htmlFor="loc-address" className="block text-sm font-bold text-slate-700 mb-2">Address</label>
        <input id="loc-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / street / area" maxLength={250} className={inputCls} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="loc-city" className="block text-sm font-bold text-slate-700 mb-2">City</label>
          <input id="loc-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Jaipur" className={inputCls} />
        </div>
        <div>
          <label htmlFor="loc-pin" className="block text-sm font-bold text-slate-700 mb-2">Pincode</label>
          <input id="loc-pin" value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" placeholder="302017" className={inputCls} />
        </div>
      </div>
      <ErrorLine id="loc-error" message={error} />
      <PrimaryButton type="button" onClick={() => void save()} loading={saving} disabled={!pinned}>
        Save and start exploring <ArrowRight size={18} />
      </PrimaryButton>
      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#12865F]"><ArrowLeft size={15} /> Back</button>
        <SkipLocation onDone={onDone} />
      </div>
    </div>
  );
}

function SkipLocation({ onDone }: { onDone: () => Promise<void> }) {
  return (
    <button type="button" onClick={() => void onDone()} className="text-sm font-bold text-[#12865F] hover:underline">
      Skip for now
    </button>
  );
}
