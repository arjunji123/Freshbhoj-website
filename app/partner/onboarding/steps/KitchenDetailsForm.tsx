"use client";

import { useEffect, useState } from "react";
import { Cloud, Home, Package, UtensilsCrossed } from "lucide-react";
import { catalogApi, onboardingApi } from "../../../../lib/kitchenApi";
import type { AiDraft } from "../../../../lib/kitchenApi";
import type { Cuisine, KitchenType } from "../../../../lib/types";
import { Button, Field, OptionCard, TextArea, TextInput } from "../../components/ui";
import { useStepForm } from "./useStepForm";
import { UsernameField, suggestUsername, useUsernameCheck } from "../../components/UsernameField";
import AiDraftPanel from "../../components/AiDraftPanel";

/** Lets the later Location step start from the radius the AI suggested (still editable there). */
export const AI_RADIUS_KEY = "fb_ai_suggested_radius_km";

const KITCHEN_TYPES: { value: KitchenType; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { value: "HOME_KITCHEN", label: "Home Kitchen", icon: Home },
  { value: "CLOUD_KITCHEN", label: "Cloud Kitchen", icon: Cloud },
  { value: "RESTAURANT", label: "Restaurant", icon: UtensilsCrossed },
  { value: "TIFFIN_SERVICE", label: "Tiffin Service", icon: Package },
];

export function KitchenDetailsForm({ onSaved, kitchenUsername }: { onSaved: () => Promise<void>; kitchenUsername?: string | null }) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState(kitchenUsername ?? "");
  const [usernameTouched, setUsernameTouched] = useState(!!kitchenUsername);
  const usernameCheck = useUsernameCheck(username, kitchenUsername ?? null);
  const [kitchenType, setKitchenType] = useState<KitchenType | null>(null);
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [prepTimeMins, setPrepTimeMins] = useState("25");
  const [opensAt, setOpensAt] = useState("08:00");
  const [closesAt, setClosesAt] = useState("22:00");
  const [cuisines, setCuisines] = useState<Cuisine[]>([]);
  const [cuisineSlugs, setCuisineSlugs] = useState<string[]>([]);
  const [aiNote, setAiNote] = useState<string | null>(null);

  useEffect(() => {
    catalogApi
      .cuisines()
      .then((list) => setCuisines(Array.isArray(list) ? list : []))
      .catch(() => setCuisines([]));
  }, []);

  const applyDraft = (draft: AiDraft) => {
    const { profile, suggestions } = draft;
    if (profile.tagline) setTagline(profile.tagline);
    if (profile.description) setDescription(profile.description);
    if (profile.prepTimeMins) setPrepTimeMins(String(profile.prepTimeMins));
    if (profile.opensAt) setOpensAt(profile.opensAt);
    if (profile.closesAt) setClosesAt(profile.closesAt);
    // The backend only returns slugs that exist; still keep only ones we can show as chips.
    const known = (profile.cuisineSlugs ?? []).filter((slug) => cuisines.some((c) => c.slug === slug));
    if (known.length > 0) setCuisineSlugs(known);
    const radius = suggestions.deliveryRadiusKm;
    if (radius && radius >= 1 && radius <= 40) {
      try {
        sessionStorage.setItem(AI_RADIUS_KEY, String(Math.round(radius)));
      } catch {
        // Storage can be blocked; the radius is only a convenience.
      }
    }
    setAiNote(
      suggestions.minimumOrderRs
        ? `The AI suggested a minimum order of about ₹${Math.round(suggestions.minimumOrderRs)}. You can decide this later.`
        : null,
    );
  };

  const { error, isSaving, submit } = useStepForm(
    () =>
      onboardingApi.kitchenDetails({
        name: name.trim(),
        username,
        // Guarded by the button's disabled state below, which requires kitchenType to be set.
        kitchenType: kitchenType as KitchenType,
        tagline: tagline.trim() || undefined,
        description: description.trim() || undefined,
        prepTimeMins: Number(prepTimeMins) ? Math.min(180, Math.max(5, Number(prepTimeMins))) : undefined,
        opensAt,
        closesAt,
        cuisineSlugs: cuisineSlugs.length > 0 ? cuisineSlugs : undefined,
      }),
    onSaved,
  );

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-extrabold text-slate-900">Your kitchen</h2>
      <Field label="Kitchen name">
        <TextInput
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (!usernameTouched) setUsername(suggestUsername(e.target.value) ?? "");
          }}
          placeholder="Annapurna Kitchen"
          maxLength={80}
        />
      </Field>
      <UsernameField
        value={username}
        onChange={(v) => {
          setUsernameTouched(true);
          setUsername(v);
        }}
        status={usernameCheck.status}
        message={usernameCheck.message}
      />
      <Field label="What kind of kitchen is this?">
        <div className="grid grid-cols-2 gap-3">
          {KITCHEN_TYPES.map(({ value, label, icon: Icon }) => (
            <OptionCard
              key={value}
              icon={<Icon size={22} />}
              label={label}
              selected={kitchenType === value}
              onClick={() => setKitchenType(value)}
            />
          ))}
        </div>
      </Field>
      <AiDraftPanel
        kitchenName={name}
        kitchenType={kitchenType ?? undefined}
        onDraft={applyDraft}
      />
      {aiNote ? <p className="text-xs font-semibold text-slate-500 -mt-3">{aiNote}</p> : null}
      <Field label="Tagline (optional)">
        <TextInput value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Fresh, nutritious meals made daily" maxLength={120} />
      </Field>
      <Field label="Description (optional)">
        <TextArea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Tell customers what makes your kitchen special" maxLength={1000} />
      </Field>
      {cuisines.length > 0 ? (
        <Field label="What do you cook? (optional)">
          <div className="flex flex-wrap gap-2">
            {cuisines.map((c) => {
              const on = cuisineSlugs.includes(c.slug);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCuisineSlugs((cur) => (on ? cur.filter((s) => s !== c.slug) : [...cur, c.slug]))}
                  className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${on ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </Field>
      ) : null}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-4">
        <Field label="Prep time (mins)">
          <TextInput inputMode="numeric" value={prepTimeMins} onChange={(e) => setPrepTimeMins(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="Opens at">
          <TextInput type="time" value={opensAt} onChange={(e) => setOpensAt(e.target.value)} />
        </Field>
        <Field label="Closes at">
          <TextInput type="time" value={closesAt} onChange={(e) => setClosesAt(e.target.value)} />
        </Field>
      </div>
      {error ? <p className="text-xs font-semibold text-red-600">{error}</p> : null}
      <Button onClick={submit} disabled={name.trim().length < 3 || !kitchenType || !usernameCheck.isOk} loading={isSaving}>
        Continue
      </Button>
    </div>
  );
}
