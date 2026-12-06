// Direct-to-Cloudinary uploads. Vercel caps request bodies at ~4.5 MB, so large files (reel videos) must not pass
// through the API: the backend signs ONE upload, the browser posts the file straight to Cloudinary (with progress),
// then the backend verifies the stored asset and returns the URL to save. When storage is not Cloudinary the sign
// step answers {mode:"server"} and callers fall back to the old multipart endpoint.

export interface DirectSignResult {
  mode: "direct" | "server";
  uploadUrl?: string;
  apiKey?: string;
  publicId?: string;
  resourceType?: "image" | "video" | "raw";
  params?: Record<string, string>;
  signature?: string;
  maxBytes?: number;
}

export interface UploadedFile {
  url: string;
  previewUrl?: string;
  isPrivate?: boolean;
}

export interface DirectUploadDeps {
  sign: (info: { mimeType: string; sizeBytes: number }) => Promise<DirectSignResult>;
  confirm: (info: { publicId: string; resourceType: "image" | "video" | "raw" }) => Promise<UploadedFile>;
  /** Used when the backend says mode:"server". */
  multipart: (file: File) => Promise<UploadedFile>;
  makeError: (message: string, status?: number) => Error;
}

export interface UploadOptions {
  /** 0-100. Called as bytes leave the browser. */
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif",
  mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", pdf: "application/pdf",
};

/** Browsers often leave File.type empty for .mov/.heic: fall back to the extension. */
export function mimeOf(file: File): string {
  if (file.type) return file.type.toLowerCase();
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

export const NETWORK_ERROR = "Upload failed. Check your connection and try again.";
const HARD_MAX_BYTES = 100 * 1024 * 1024;

interface XhrResult { status: number; json: { error?: { message?: string } } | null }

function xhrPost(url: string, form: FormData, opts: UploadOptions): Promise<XhrResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) opts.onProgress?.(Math.min(99, Math.round((e.loaded / e.total) * 100)));
    };
    xhr.onerror = () => reject(new Error("network"));
    xhr.ontimeout = () => reject(new Error("network"));
    xhr.onabort = () => reject(new DOMException("Aborted", "AbortError"));
    xhr.onload = () => {
      let json: XhrResult["json"] = null;
      try { json = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      resolve({ status: xhr.status, json });
    };
    opts.signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(form);
  });
}

export async function uploadFileDirect(file: File, deps: DirectUploadDeps, opts: UploadOptions = {}): Promise<UploadedFile> {
  if (file.size <= 0) throw deps.makeError("That file is empty.", 400);
  if (file.size > HARD_MAX_BYTES) {
    throw deps.makeError(`That file is too large (${Math.round(file.size / 1024 / 1024)} MB). The limit is 100 MB.`, 413);
  }
  const signed = await deps.sign({ mimeType: mimeOf(file), sizeBytes: file.size });
  if (signed.mode !== "direct" || !signed.uploadUrl || !signed.params || !signed.signature || !signed.apiKey || !signed.publicId || !signed.resourceType) {
    const out = await deps.multipart(file);
    opts.onProgress?.(100);
    return out;
  }

  const form = new FormData();
  for (const [k, v] of Object.entries(signed.params)) form.append(k, v);
  form.append("api_key", signed.apiKey);
  form.append("signature", signed.signature);
  form.append("file", file);
  opts.onProgress?.(0);
  let res: XhrResult;
  try {
    res = await xhrPost(signed.uploadUrl, form, opts);
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw deps.makeError(NETWORK_ERROR, 0);
  }
  if (res.status < 200 || res.status >= 300) {
    const raw = String(res.json?.error?.message ?? "");
    if (/size|large/i.test(raw)) throw deps.makeError("That file is too large.", 413);
    if (/format|allowed|invalid image|unsupported/i.test(raw)) throw deps.makeError("That file type is not supported.", 400);
    if (/signature|timestamp|expired/i.test(raw)) throw deps.makeError("The upload expired. Please try again.", 400);
    throw deps.makeError("Upload failed. Please try again.", res.status);
  }
  opts.onProgress?.(99);
  // Verify (retry once on a network blip: the asset is already uploaded).
  let out: UploadedFile;
  try {
    out = await deps.confirm({ publicId: signed.publicId, resourceType: signed.resourceType });
  } catch (e) {
    if ((e as { status?: number }).status === 0) out = await deps.confirm({ publicId: signed.publicId, resourceType: signed.resourceType });
    else throw e;
  }
  opts.onProgress?.(100);
  return out;
}
