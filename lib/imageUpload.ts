// Browser-side image prep for uploads. The backend accepts .heic/.heif but does no conversion and most
// browsers cannot render HEIC, so HEIC/HEIF photos are converted to JPEG here (canvas) before upload.
// Decoding HEIC works in Safari; elsewhere we throw a friendly error.

export const HEIC_UNSUPPORTED_MESSAGE = "This photo format isn't supported by your browser. Please choose a JPG or PNG.";

export class ImageFormatError extends Error {
  constructor(message = HEIC_UNSUPPORTED_MESSAGE) {
    super(message);
    this.name = "ImageFormatError";
  }
}

/** Add to `accept` attributes that take images. */
export const IMAGE_ACCEPT_EXTRA = ".heic,.heif";

export function isHeic(file: File): boolean {
  const t = (file.type || "").toLowerCase();
  return t === "image/heic" || t === "image/heif" || t === "image/heic-sequence" || t === "image/heif-sequence" || /\.(heic|heif)$/i.test(file.name);
}

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall through to <img> decode */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

/** Returns the file untouched unless it is HEIC/HEIF, in which case a JPEG File is returned. Throws an Error with a user-facing message. */
export async function prepareImageForUpload(file: File): Promise<File> {
  if (!isHeic(file)) return file;
  try {
    const d = await decode(file);
    if (!d.width || !d.height) throw new Error("empty");
    const canvas = document.createElement("canvas");
    canvas.width = d.width;
    canvas.height = d.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.drawImage(d.source, 0, 0);
    d.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.9));
    if (!blob) throw new Error("encode failed");
    return new File([blob], file.name.replace(/\.(heic|heif)$/i, "") + ".jpg", { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    throw new ImageFormatError();
  }
}
