"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, X } from "lucide-react";
import { CustomerApiError } from "../../lib/customerApi";
import { useCustomerAuth } from "../../lib/CustomerAuthProvider";
import { addToCart, kitchensApi, mealsApi, reelsApi, storiesApi } from "../../lib/browseApi";
import { REASONS, SIGNIN_REQUIRED_EVENT, hasPendingIntent, takePendingIntent, type PendingIntent, type SignInRequiredDetail } from "../../lib/guestGate";

/**
 * "Sign in to continue" dialog. Any guest-gated action (see lib/guestGate.ts) fires `fb-signin-required`;
 * the buttons carry `?next=` so the visitor lands back on the same page and `ResumeGate` finishes the action.
 */
export function SignInPrompt() {
  const [detail, setDetail] = useState<SignInRequiredDetail | null>(null);
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const on = (e: Event) => {
      openerRef.current = document.activeElement as HTMLElement | null;
      setDetail((e as CustomEvent<SignInRequiredDetail>).detail);
    };
    window.addEventListener(SIGNIN_REQUIRED_EVENT, on);
    return () => window.removeEventListener(SIGNIN_REQUIRED_EVENT, on);
  }, []);

  // Closes when the visitor navigates elsewhere (browser back etc.).
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setDetail(null);
  }

  const close = useCallback(() => {
    setDetail(null);
    openerRef.current?.focus?.();
  }, []);

  useEffect(() => {
    if (!detail) return;
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLElement>("a,button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab" && dialog) {
        const f = Array.from(dialog.querySelectorAll<HTMLElement>("a[href],button:not([disabled])"));
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [detail, close]);

  if (!detail) return null;
  const q = encodeURIComponent(detail.next);
  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-4" role="presentation">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={close} className="absolute inset-0 bg-[#0D1B1E]/55 backdrop-blur-[2px] cursor-default" />
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="signin-prompt-title" className="fb-pop relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-[0_30px_80px_-20px_rgba(12,74,56,0.5)]">
        <button type="button" onClick={close} aria-label="Close" className="absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100">
          <X size={18} />
        </button>
        <span className="w-12 h-12 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><Lock size={22} /></span>
        <h2 id="signin-prompt-title" className="mt-4 text-xl font-extrabold text-[#0D1B1E]">Sign in to continue</h2>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{(detail.intent.kind === "generic" && detail.intent.reason) || REASONS[detail.intent.kind]} It only takes a phone number and a code.</p>
        <div className="mt-5 flex flex-col gap-2.5">
          <Link href={`/signin?next=${q}`} className="h-12 rounded-full bg-[#12865F] text-white font-extrabold flex items-center justify-center hover:bg-[#0C6B4A] transition-colors">Sign in</Link>
          <Link href={`/signup?next=${q}`} className="h-12 rounded-full border-2 border-[#12865F] text-[#12865F] font-extrabold flex items-center justify-center hover:bg-[#EEFBF4] transition-colors">Create an account</Link>
          <button type="button" onClick={close} className="h-10 text-sm font-bold text-slate-500 hover:text-slate-700">Not now</button>
        </div>
      </div>
    </div>
  );
}

const DONE: Record<PendingIntent["kind"], string> = {
  "favorite-meal": "Saved to your favourites",
  "follow-kitchen": "You are now following this kitchen",
  "like-reel": "Liked",
  "save-reel": "Saved for later",
  "like-story": "Liked",
  "add-to-cart": "Added to your cart",
  generic: "",
};

async function run(intent: PendingIntent): Promise<string> {
  try {
    switch (intent.kind) {
      case "favorite-meal":
        await mealsApi.toggleFavorite(intent.mealId);
        break;
      case "follow-kitchen":
        await kitchensApi.toggleFollow(intent.kitchenId);
        break;
      case "like-reel":
        await reelsApi.toggleLike(intent.reelId);
        break;
      case "save-reel":
        await reelsApi.toggleSave(intent.reelId);
        break;
      case "like-story":
        await storiesApi.toggleLike(intent.storyId);
        break;
      case "add-to-cart":
        await addToCart(intent.input);
        break;
      default:
        return "";
    }
    return DONE[intent.kind];
  } catch (e) {
    if (e instanceof CustomerApiError && e.code === "CART_KITCHEN_CONFLICT") return "Your cart has dishes from another kitchen. Tap Add to cart again to replace it.";
    return "We could not finish that automatically. Please try again.";
  }
}

/**
 * After a guest signs in and lands back on the page they came from, replays the action they were trying
 * (favourite, follow, like, save, add to cart), then remounts the page so it shows the fresh state.
 */
export function ResumeGate({ children }: { children: React.ReactNode }) {
  const { status } = useCustomerAuth();
  const pathname = usePathname();
  const [epoch, setEpoch] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (status !== "authenticated" || started.current || !pathname || !hasPendingIntent()) return;
    const intent = takePendingIntent(pathname);
    if (!intent) return;
    started.current = true;
    void run(intent).then((msg) => {
      started.current = false;
      if (msg) setToast(msg);
      setEpoch((n) => n + 1);
    });
  }, [status, pathname]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <>
      <div key={epoch} className="contents">{children}</div>
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-28 lg:bottom-8 z-[65] flex justify-center px-4">
        {toast ? <p className="fb-pop pointer-events-auto max-w-sm rounded-full bg-[#0D1B1E] text-white text-sm font-bold px-5 py-3 shadow-lg text-center">{toast}</p> : null}
      </div>
    </>
  );
}
