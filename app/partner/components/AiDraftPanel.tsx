"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { ApiError, kitchenProfileApi, type AiDraft } from "../../../lib/kitchenApi";
import { Button, Field, TextArea, TextInput } from "./ui";

/**
 * "Generate with AI" helper for kitchen details. It only produces a DRAFT: the
 * parent copies it into editable fields and the owner reviews it and presses
 * the normal Save. Any failure is shown inline; the form keeps working by hand.
 */
export default function AiDraftPanel({
  kitchenName,
  kitchenType,
  city,
  area,
  onDraft,
}: {
  kitchenName: string;
  kitchenType?: string;
  city?: string;
  area?: string;
  onDraft: (draft: AiDraft) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cuisine, setCuisine] = useState("");
  const [notes, setNotes] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [language, setLanguage] = useState<"en" | "hi" | "hinglish">("en");

  const canGenerate = kitchenName.trim().length >= 3;

  const generate = async () => {
    if (!canGenerate || isGenerating) return;
    setError(null);
    setDone(false);
    setNotice(null);
    setIsGenerating(true);
    try {
      const draft = await kitchenProfileApi.aiDraft({
        kitchenName: kitchenName.trim(),
        cuisine: cuisine.trim() || undefined,
        kitchenType: kitchenType || undefined,
        city: city?.trim() || undefined,
        area: area?.trim() || undefined,
        notes: notes.trim() || undefined,
        language,
        includeMenu: false,
      });
      onDraft(draft);
      setNotice(draft.source === "TEMPLATE" ? draft.notice || "This is a simple starter template, not a personalised AI draft." : null);
      setDone(true);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? "You have used all your AI drafts for this hour (10 per hour). Please try again later, or fill the details in yourself."
          : err instanceof ApiError && err.status !== 404 && err.status !== 0
            ? `${err.message} You can still fill the details in yourself.`
            : "The AI helper is not available right now. You can fill the details in yourself, or try again in a moment.",
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#12865F]/20 bg-[#12865F]/5 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="w-9 h-9 rounded-xl bg-[#12865F]/10 text-[#12865F] flex items-center justify-center shrink-0">
          <Sparkles size={17} />
        </span>
        <div className="flex-1 min-w-[10rem]">
          <p className="text-sm font-extrabold text-slate-800">Not sure what to write?</p>
          <p className="text-xs text-slate-500">Let AI write a first draft. You check and change it before saving.</p>
        </div>
        {!open ? (
          <Button variant="outline" className="!py-2 !px-3.5 !text-xs shrink-0" onClick={() => setOpen(true)}>
            Generate with AI
          </Button>
        ) : null}
      </div>

      {open ? (
        <div className="mt-4 flex flex-col gap-3">
          <Field label="What do you cook? (optional)">
            <TextInput value={cuisine} onChange={(e) => setCuisine(e.target.value)} placeholder="e.g. North Indian thali, Rajasthani" maxLength={80} />
          </Field>
          <Field label="Anything else we should know? (optional)">
            <TextArea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. home-style food, less oil, popular with office-goers"
              maxLength={300}
            />
          </Field>
          <Field label="Language">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as "en" | "hi" | "hinglish")}
              className="w-full rounded-xl border-2 border-slate-200 bg-white px-3.5 py-3 text-sm font-semibold text-slate-700"
            >
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="hinglish">Hinglish</option>
            </select>
          </Field>
          {!canGenerate ? <p className="text-xs font-semibold text-amber-600">Enter your kitchen name first (at least 3 letters).</p> : null}
          {error ? <p className="text-xs font-semibold text-red-600">{error}</p> : null}
          {isGenerating ? <p className="text-xs font-semibold text-slate-500">Writing your draft. This can take up to 15 seconds, please wait.</p> : null}
          {notice ? <p className="text-xs font-semibold text-amber-700">{notice}</p> : null}
          {done ? (
            <p className="text-xs font-semibold text-emerald-700">
              Draft added to the fields below. It was written by AI, so please read it and fix anything that is not right before you save.
            </p>
          ) : null}
          <div className="flex gap-3">
            <Button onClick={generate} loading={isGenerating} disabled={!canGenerate}>
              <Sparkles size={15} /> {done ? "Generate again" : "Generate draft"}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={isGenerating}>
              Close
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
