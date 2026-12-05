"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Gift,
  Hash,
  LocateFixed,
  Mail,
  MapPin,
  PartyPopper,
  Route,
  ShieldCheck,
  UserRound,
} from "lucide-react";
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
  loading: () => <div className="h-[300px] rounded-2xl bg-slate-100 animate-pulse" />,
});

const DEFAULT_LATITUDE = 26.9124; // Jaipur, same default as the app
const DEFAULT_LONGITUDE = 75.7873;

const STEPS = [
  { label: "Your details", hint: "Name and email", icon: UserRound },
  { label: "Referral", hint: "Optional bonus coins", icon: Gift },
  { label: "Location", hint: "Kitchens near you", icon: MapPin },
] as const;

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

  const goTo = (n: number) => {
    setStep(n);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const finish = async () => {
    await refreshUser();
    router.replace("/explore");
  };

  const firstName = user?.fullName?.split(" ")[0];
  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-[minmax(360px,0.8fr)_1.4fr] bg-[#F3F8F8] font-sans">
      {/* ── Brand / progress panel ─────────────────────────────────────── */}
      <aside className="relative overflow-hidden text-white bg-[linear-gradient(160deg,#2BBE82_0%,#12865F_45%,#0C4A38_100%)] px-5 sm:px-8 pt-6 pb-20 lg:pb-10 lg:px-12 lg:py-10 flex flex-col lg:sticky lg:top-0 lg:h-screen">
        <div className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 rounded-full bg-[#5EE6D0]/30 blur-3xl animate-[drift_14s_ease-in-out_infinite]" />
        <div className="pointer-events-none absolute -bottom-32 -right-20 w-[28rem] h-[28rem] rounded-full bg-[#FFC21A]/15 blur-3xl animate-[drift_18s_ease-in-out_infinite_reverse]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />

        <div className="relative flex items-center justify-between">
          <Link href="/" aria-label="FreshBhoj home">
            <BrandLogo variant="white" className="w-[130px] sm:w-[160px]" />
          </Link>
          <span className="lg:hidden text-sm font-bold text-white/90 bg-white/15 backdrop-blur rounded-full px-3 py-1">
            Step {step + 1} of {STEPS.length}
          </span>
        </div>

        <div className="relative mt-7 lg:mt-14 fb-rise">
          <h1 className="text-3xl sm:text-4xl xl:text-5xl font-extrabold leading-[1.08] max-w-md">
            Almost there{firstName ? `, ${firstName}` : ""}!
          </h1>
          <p className="text-white/85 mt-3 text-sm sm:text-base lg:text-lg max-w-sm leading-relaxed">
            A few quick details and we will show you fresh home kitchens near you.
          </p>
        </div>

        {/* Mobile: slim progress bar */}
        <div className="relative lg:hidden mt-6" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label="Signup progress">
          <div className="h-1.5 rounded-full bg-white/25 overflow-hidden">
            <div className="h-full rounded-full bg-white transition-[width] duration-500 ease-out" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-sm font-semibold text-white/90">{STEPS[step].label}</p>
        </div>

        {/* Desktop: vertical stepper */}
        <ol className="relative hidden lg:flex flex-col mt-12" aria-label="Progress">
          {STEPS.map(({ label, hint, icon: Icon }, i) => {
            const done = i < step;
            const current = i === step;
            return (
              <li key={label} className="relative flex gap-4 pb-8 last:pb-0" aria-current={current ? "step" : undefined}>
                {i < STEPS.length - 1 ? (
                  <span className={`absolute left-[19px] top-11 bottom-1 w-0.5 rounded-full transition-colors ${done ? "bg-white" : "bg-white/25"}`} aria-hidden />
                ) : null}
                <span
                  className={`relative z-[1] w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${
                    done ? "bg-white text-[#12865F]" : current ? "bg-white text-[#12865F] ring-4 ring-white/30" : "bg-white/15 text-white/80"
                  }`}
                >
                  {done ? <Check size={18} strokeWidth={3} /> : <Icon size={18} />}
                </span>
                <div className="pt-0.5">
                  <p className={`font-bold ${current || done ? "text-white" : "text-white/70"}`}>{label}</p>
                  <p className={`text-sm ${current ? "text-white/85" : "text-white/55"}`}>{hint}</p>
                </div>
              </li>
            );
          })}
        </ol>

        {/* Desktop visual */}
        <div className="relative hidden lg:block flex-1 min-h-0 mt-6" aria-hidden>
          <div className="absolute right-[-6%] bottom-[-14%] h-[92%] aspect-[9/18.5] drop-shadow-[0_40px_40px_rgba(0,0,0,0.3)] opacity-95">
            <Image src="/phone_image1.png" alt="" fill sizes="320px" className="object-contain" />
          </div>
          <div className="absolute left-[2%] bottom-[4%] w-28 xl:w-32 animate-float">
            <Image src="/food/momo.webp" alt="" width={140} height={140} className="drop-shadow-[0_18px_24px_rgba(0,0,0,0.3)] -rotate-6" />
          </div>
        </div>
      </aside>

      {/* ── Form pane ─────────────────────────────────────────────────── */}
      <main className="relative flex items-start lg:items-center justify-center px-4 sm:px-6 -mt-12 lg:mt-0 pb-12 lg:py-12">
        <div className={`w-full ${step === 2 ? "max-w-4xl" : "max-w-xl"} transition-[max-width] duration-300`}>
          <div key={step} className="fb-rise rounded-[2rem] bg-white p-6 sm:p-9 lg:p-10 shadow-[0_30px_80px_-30px_rgba(12,74,56,0.35)] lg:shadow-[0_30px_90px_-40px_rgba(12,74,56,0.3)] border border-[#12865F]/5">
            {step === 0 ? (
              <DetailsStep
                initialName={user?.fullName ?? ""}
                initialEmail={user?.email ?? ""}
                onSaved={(u) => {
                  setUser(u);
                  goTo(1);
                }}
              />
            ) : null}
            {step === 1 ? <ReferralStep onBack={() => goTo(0)} onNext={() => goTo(2)} /> : null}
            {step === 2 ? <LocationStep onBack={() => goTo(1)} onDone={finish} /> : null}
          </div>
          <p className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldCheck size={15} className="text-[#12865F]" aria-hidden /> Your details are private and only used to deliver your food.
          </p>
        </div>
      </main>
    </div>
  );
}

// ── Shared building blocks ──────────────────────────────────────────────

function StepHeader({ icon: Icon, title, text }: { icon: typeof UserRound; title: string; text: string }) {
  return (
    <div className="mb-7 flex items-start gap-4">
      <span className="w-12 h-12 rounded-2xl bg-[linear-gradient(135deg,#2BBE82,#12865F)] text-white flex items-center justify-center shrink-0 shadow-[0_12px_24px_-10px_rgba(18,134,95,0.6)]">
        <Icon size={22} />
      </span>
      <div>
        <h2 className="text-2xl sm:text-[1.7rem] leading-tight font-extrabold text-[#0C4A38]">{title}</h2>
        <p className="text-slate-500 mt-1 text-[15px]">{text}</p>
      </div>
    </div>
  );
}

function ErrorLine({ id, message }: { id: string; message: string | null }) {
  return (
    <p id={id} role="alert" aria-live="polite" className={message ? "text-sm font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-3.5 py-2.5" : "sr-only"}>
      {message ?? ""}
    </p>
  );
}

/** Labelled input with a leading icon and an optional check when valid. */
function Field({
  id,
  label,
  optional,
  icon: Icon,
  valid,
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; optional?: boolean; icon: typeof UserRound; valid?: boolean }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-bold text-[#0C4A38] mb-2">
        {label} {optional ? <span className="font-medium text-slate-400">(optional)</span> : null}
      </label>
      <div className="relative group">
        <Icon size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#12865F] transition-colors pointer-events-none" aria-hidden />
        <input
          id={id}
          {...props}
          className="w-full rounded-2xl bg-slate-50 border-2 border-slate-200 pl-11 pr-11 py-3.5 text-base font-semibold text-[#0D1B1E] outline-none transition-all hover:border-slate-300 focus:bg-white focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10 placeholder:text-slate-400 placeholder:font-medium"
        />
        {valid ? <Check size={18} className="absolute right-4 top-1/2 -translate-y-1/2 text-[#12865F]" aria-hidden /> : null}
      </div>
    </div>
  );
}

function BackSkipRow({ onBack, onSkip }: { onBack: () => void; onSkip?: () => void }) {
  return (
    <div className="flex items-center justify-between pt-1">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 h-10 px-3 -ml-3 rounded-full text-sm font-bold text-slate-500 hover:text-[#12865F] hover:bg-[#EEFBF4] transition-colors">
        <ArrowLeft size={16} /> Back
      </button>
      {onSkip ? (
        <button type="button" onClick={onSkip} className="h-10 px-4 rounded-full text-sm font-bold text-[#12865F] hover:bg-[#EEFBF4] transition-colors">
          Skip for now
        </button>
      ) : null}
    </div>
  );
}

// ── Step 1: personal details (POST /customer/profile/complete) ──────────

function DetailsStep({ initialName, initialEmail, onSaved }: { initialName: string; initialEmail: string; onSaved: (u: Awaited<ReturnType<typeof customerProfileApi.complete>>) => void }) {
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const nameOk = name.trim().length >= 2;
  const emailFilled = email.trim().length > 0;
  const emailOk = !emailFilled || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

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
      <StepHeader icon={UserRound} title="Tell us about you" text="What should we call you?" />
      <Field id="pd-name" label="Full name" icon={UserRound} valid={nameOk} value={name} onChange={(e) => { setName(e.target.value); setError(null); }} autoComplete="name" autoFocus maxLength={80} placeholder="Your name" aria-describedby="pd-error" />
      <Field id="pd-email" label="Email" optional icon={Mail} valid={emailFilled && emailOk} type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} autoComplete="email" placeholder="you@example.com" aria-describedby="pd-error" />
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
      <div className="text-center py-10" role="status">
        <span className="w-20 h-20 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center mx-auto mb-5 ring-8 ring-[#12865F]/5"><PartyPopper size={34} /></span>
        <h2 className="text-3xl font-extrabold text-[#0C4A38]">+{coins} FreshBhoj Coins!</h2>
        <p className="text-slate-500 mt-2">Added to your account. On to the last step…</p>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void apply(); }} className="flex flex-col gap-5">
      <StepHeader icon={Gift} title="Got a referral code?" text="Enter a friend's code and you both get FreshBhoj Coins. Totally optional." />
      <Field
        id="ref-code"
        label="Referral code"
        icon={Hash}
        valid={code.length >= 4}
        value={code}
        onChange={(e) => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")); setError(null); }}
        maxLength={12}
        autoCapitalize="characters"
        autoCorrect="off"
        autoFocus
        placeholder="e.g. FRESH2026"
        aria-describedby="ref-error"
      />
      <ErrorLine id="ref-error" message={error} />
      <PrimaryButton type="submit" loading={busy} disabled={!code.trim()}>Apply code</PrimaryButton>
      <BackSkipRow onBack={onBack} onSkip={onNext} />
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

      <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
        {/* Map column */}
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={useMyLocation}
            disabled={locating}
            className="self-start inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#EEFBF4] text-[#0C4A38] text-sm font-bold hover:bg-[#dff6ea] disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]"
          >
            <LocateFixed size={17} className={locating ? "animate-pulse" : ""} /> {locating ? "Locating…" : "Use my current location"}
          </button>
          <MapPicker key={mapKey} latitude={latitude} longitude={longitude} onMoveEnd={onMoveEnd} height={320} />
          <p className="text-xs text-slate-500">{geocoding ? "Looking up address…" : "Drag the map so the pin sits on your delivery spot."}</p>
        </div>

        {/* Fields column */}
        <div className="flex flex-col gap-5">
          <Field id="loc-address" label="Address" icon={Route} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / street / area" maxLength={250} autoComplete="street-address" />
          <div className="grid grid-cols-2 gap-4">
            <Field id="loc-city" label="City" icon={Building2} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Jaipur" autoComplete="address-level2" />
            <Field id="loc-pin" label="Pincode" icon={Hash} value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" placeholder="302017" autoComplete="postal-code" valid={/^\d{6}$/.test(pincode)} />
          </div>
          <ErrorLine id="loc-error" message={error} />
          <PrimaryButton type="button" onClick={() => void save()} loading={saving} disabled={!pinned}>
            Save and start exploring <ArrowRight size={18} />
          </PrimaryButton>
          {!pinned ? <p className="text-xs text-slate-500 -mt-2 text-center">Move the map or use your location to continue.</p> : null}
        </div>
      </div>

      <BackSkipRow onBack={onBack} onSkip={() => void onDone()} />
    </div>
  );
}
