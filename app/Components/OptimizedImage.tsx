"use client";

import { useEffect, useRef, useState, type ImgHTMLAttributes, type ReactNode } from "react";
import { preload } from "react-dom";
import { Leaf } from "lucide-react";
import { cldSrcSet, cldUrl, isCloudinary, placeholderColor, type ImgFit } from "../../lib/imageUrl";

const DEFAULT_WIDTHS = [240, 360, 480, 640, 828, 1080, 1440];

export interface OptimizedImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "alt"> {
  src: string | null | undefined;
  alt?: string;
  /** Displayed width in CSS px when it is fixed (avatars, thumbnails): serves `w` @1x and 2w @2x. */
  w?: number;
  /** Fluid images: candidate widths for `srcset` (default 240..1440). Pair with `sizes`. */
  widths?: number[];
  /** CDN crop behaviour. Default `limit` (keep ratio, never upscale). */
  fit?: ImgFit;
  /** width / height of the box. Reserves the space (zero CLS) when the parent does not size the image. */
  ratio?: number;
  /** The LCP image only: eager, fetchpriority=high and a `<link rel=preload>`. Everything else is lazy. */
  priority?: boolean;
  /** Rendered instead of the image when `src` is empty or fails to load. Default: a branded leaf tile. */
  fallback?: ReactNode;
}

/**
 * THE way to render an image on the website (a lint rule rejects raw `<img>` elsewhere).
 *  - asks the CDN for the right size (cldUrl / srcset), so phones never download desktop originals
 *  - paints a brand-tinted box instantly, so nothing is blank or white while loading
 *  - never renders an empty `src`; a missing or broken image becomes the branded fallback tile in the same box
 *  - lazy + async decode unless `priority`
 */
export default function OptimizedImage({ src, alt = "", w, widths, fit, ratio, priority, fallback, sizes, className = "", style, width, height, onError, onLoad, loading, decoding, ...rest }: OptimizedImageProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const ref = useRef<HTMLImageElement>(null);
  const cdn = isCloudinary(src) || (!!src && src.includes("images.unsplash.com"));
  // Photos get the instant tint; local /public assets (logos, icons with transparency) must not.
  const remote = !!src && /^https?:\/\//.test(src);
  const fixed = w ?? (typeof width === "number" ? width : undefined);

  let finalSrc = src ?? "";
  let srcSet: string | undefined;
  let finalSizes = sizes;
  if (src && cdn) {
    if (fixed) {
      const h = ratio ? Math.round(fixed / ratio) : typeof height === "number" ? height : undefined;
      const o = { fit: fit ?? (h ? ("cover" as const) : ("limit" as const)), h };
      finalSrc = cldUrl(src, { ...o, w: fixed });
      srcSet = `${cldUrl(src, { ...o, w: fixed * 2 })} 2x`;
    } else {
      const ws = widths ?? DEFAULT_WIDTHS;
      finalSrc = cldUrl(src, { w: ws[Math.min(2, ws.length - 1)], fit, h: ratio ? Math.round(ws[Math.min(2, ws.length - 1)] / ratio) : undefined });
      srcSet = cldSrcSet(src, ws, { fit, ratio });
      finalSizes = sizes ?? "100vw";
    }
  }

  if (priority && finalSrc && typeof window === "undefined") {
    preload(finalSrc, { as: "image", fetchPriority: "high", ...(srcSet ? { imageSrcSet: srcSet, imageSizes: finalSizes } : {}) });
  }

  // An error that fired before React attached onError (server-rendered <img> that 404ed): detect after mount.
  useEffect(() => {
    const el = ref.current;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (el && src && el.complete && el.naturalWidth === 0) setFailed(src);
  }, [src]);

  // A video URL in an image slot (bad data) can never paint: show the fallback at once instead of after a failed request.
  if (!src || failed === src || /\.(mp4|webm|mov|m3u8)(\?|$)/i.test(src)) {
    return (
      <div role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} className={`flex items-center justify-center bg-[linear-gradient(135deg,#EEFBF4,#cdeedd)] text-[#12865F]/50 ${className}`} style={{ ...(ratio ? { aspectRatio: String(ratio) } : null), ...style, ...(typeof width === "number" && !className.includes("w-") ? { width } : null), ...(typeof height === "number" && !className.includes("h-") ? { height } : null) }}>
        {fallback ?? <Leaf size={typeof width === "number" ? Math.max(14, Math.min(32, Math.round(width / 3))) : 28} />}
      </div>
    );
  }
  return (
    // eslint-disable-next-line no-restricted-syntax, @next/next/no-img-element -- the one sanctioned <img>
    <img
      ref={ref}
      src={finalSrc}
      srcSet={srcSet}
      sizes={srcSet && !fixed ? finalSizes : undefined}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : (loading ?? "lazy")}
      decoding={priority ? "sync" : (decoding ?? "async")}
      fetchPriority={priority ? "high" : undefined}
      onError={(e) => {
        setFailed(src);
        onError?.(e);
      }}
      onLoad={onLoad}
      className={className}
      style={{ ...(remote ? { backgroundColor: placeholderColor(src) } : null), ...(ratio ? { aspectRatio: String(ratio) } : null), ...style }}
      {...rest}
    />
  );
}
