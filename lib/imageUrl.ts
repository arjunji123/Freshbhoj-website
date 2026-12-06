/**
 * Image / video URL helpers. Every image the site renders goes through `OptimizedImage`, which uses these to ask the CDN
 * for the size the screen actually needs (Cloudinary transformations, Unsplash `w=`), never the 4000px original.
 * Anything that is not a known CDN is returned untouched, so a bad / unknown URL can never be made worse.
 */
export type ImgFit = "cover" | "contain" | "limit";
export interface CldOpts {
  /** Target width in CSS px (the helper multiplies by `dpr`). */
  w?: number;
  h?: number;
  /** cover = crop to the box (c_fill), limit = never upscale, keep ratio (c_limit), contain = c_fit. */
  fit?: ImgFit;
  /** Device pixel ratio multiplier (default 1: pass the already-multiplied width in srcsets). */
  dpr?: number;
  quality?: "auto" | "auto:eco" | "auto:low" | "auto:good";
}

const CLD = /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/(image|video)\/upload\/)(.*)$/;
const CROP: Record<ImgFit, string> = { cover: "c_fill,g_auto", contain: "c_fit", limit: "c_limit" };
// Parts of an already-present transformation segment that we replace; everything else (e_*, g_*, a_*) is kept.
const OURS = /^(f|q|w|h|c|dpr|vc|ac)_/;

/** Splits the path after `/upload/` into [existing transformation segment | "", rest (version/public id)]. */
function splitTransform(path: string): [string, string] {
  const parts = path.split("/");
  const first = parts[0] ?? "";
  // A transformation segment contains `_` params joined by commas; a version is v123; a public id folder is neither.
  if (/^[a-z]{1,3}_[^/]+/.test(first) && !/^v\d+$/.test(first)) return [first, parts.slice(1).join("/")];
  return ["", path];
}

export function isCloudinary(url: string | null | undefined): boolean {
  return !!url && CLD.test(url);
}

/**
 * `cldUrl(url, { w: 320, h: 240, fit: "cover" })`. Merges cleanly with the `f_auto,q_auto` already stored in
 * Cloudinary URLs (no duplicate params, existing e_/g_ params kept). Non-Cloudinary hosts: Unsplash gets `w`/`q`,
 * everything else is returned as is.
 */
export function cldUrl(url: string | null | undefined, o: CldOpts = {}): string {
  if (!url) return "";
  const m = CLD.exec(url);
  if (m) {
    const [head, kind, tail] = [m[1], m[2], m[3]];
    const [existing, rest] = splitTransform(tail);
    const keep = existing ? existing.split(",").filter((p) => p && !OURS.test(p)) : [];
    const dpr = o.dpr ?? 1;
    const q = o.quality ?? "auto";
    const params: string[] = kind === "video" ? [`q_${q}`, "vc_auto"] : ["f_auto", `q_${q}`];
    if (o.w) params.push(`w_${Math.round(o.w * dpr)}`);
    if (o.h) params.push(`h_${Math.round(o.h * dpr)}`);
    if (o.w || o.h) params.push(CROP[o.fit ?? (o.w && o.h ? "cover" : "limit")]);
    return `${head}${[...params, ...keep].join(",")}/${rest}`;
  }
  try {
    const u = new URL(url);
    if (u.hostname === "images.unsplash.com" && o.w) {
      u.searchParams.set("w", String(Math.round(o.w * (o.dpr ?? 1))));
      if (o.h) u.searchParams.set("h", String(Math.round(o.h * (o.dpr ?? 1))));
      u.searchParams.set("q", "75");
      u.searchParams.set("auto", "format");
      u.searchParams.set("fit", "crop");
      return u.toString();
    }
  } catch {
    /* relative or malformed: pass through */
  }
  return url;
}

/** `srcset` with width descriptors, e.g. `url_320 320w, url_640 640w`. Returns undefined for non-resizable hosts. */
export function cldSrcSet(url: string | null | undefined, widths: number[], o: Omit<CldOpts, "w" | "dpr"> & { ratio?: number } = {}): string | undefined {
  if (!url || cldUrl(url, { w: 100 }) === url) return undefined;
  return widths.map((w) => `${cldUrl(url, { ...o, w, h: o.ratio ? Math.round(w / o.ratio) : undefined })} ${w}w`).join(", ");
}

/** A reel/story video at a mobile-friendly size: `q_auto,vc_auto,w_720`. Other hosts are returned untouched. */
export function videoUrl(url: string | null | undefined, w = 720): string {
  if (!url) return "";
  return cldUrl(url, { w, fit: "limit" });
}

/** First frame of a Cloudinary video as a jpg (poster fallback when a reel has no thumbnail). */
export function videoPoster(url: string | null | undefined, w = 480): string | null {
  const m = url ? CLD.exec(url) : null;
  if (!m || m[2] !== "video") return null;
  const [, rest] = splitTransform(m[3]);
  return `${m[1]}so_0,f_jpg,q_auto,w_${w},c_limit/${rest.replace(/\.[a-z0-9]+$/i, "")}.jpg`;
}

// ── instant placeholder ──────────────────────────────────────────────────────
// A soft brand-green tint, picked from the URL hash so neighbouring cards differ. Painted behind the <img> so the box is
// never blank or white while bytes arrive (a real dominant colour needs server-side image analysis).
const TINTS = ["#E3F5EC", "#D6EFE2", "#EAF6EE", "#DCEFE6", "#E6F3E4", "#DDF1E8", "#EDF7F1", "#D9ECE0"];
export function placeholderColor(url: string | null | undefined): string {
  let h = 0;
  for (let i = 0; i < (url?.length ?? 0); i++) h = (h * 31 + url!.charCodeAt(i)) | 0;
  return TINTS[Math.abs(h) % TINTS.length];
}
