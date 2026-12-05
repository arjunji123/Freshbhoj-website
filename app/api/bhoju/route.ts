import { NextResponse } from "next/server";

const MAX_MESSAGE = 500;
const LIMIT = 10;
const WINDOW_MS = 60_000;
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;

// Best-effort limit, kept per server instance. The backend also rate-limits per IP.
const hits = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const entry = hits.get(ip);
  if (!entry || entry.resetAt < now) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > LIMIT;
}

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Proxies to the backend Bhoju (Gemini with template fallback) on the web channel: counts only, never dish cards. */
export async function POST(req: Request) {
  if (!BASE_URL) return fail("Bhoju's chat is not switched on yet. Please check back soon.", 503);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (isRateLimited(ip)) return fail("Too many messages. Please wait a minute.", 429);

  const body = await req.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, MAX_MESSAGE) : "";
  if (!message) return fail("Please type a message.", 400);

  const history = (Array.isArray(body.history) ? body.history.slice(-6) : [])
    .filter((m: { text?: unknown }) => typeof m?.text === "string" && m.text)
    .map((m: { role?: string; text: string }) => ({
      role: m.role === "user" ? "user" : "bhoju",
      text: m.text.slice(0, MAX_MESSAGE),
    }));

  try {
    const res = await fetch(`${BASE_URL}/api/v1/bhoju/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": ip },
      body: JSON.stringify({ message, history, channel: "web" }),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.status === 429) return fail("Bhoju needs a breather. Please wait a minute and try again.", 429);
    if (!res.ok) throw new Error(`Backend ${res.status}`);
    const json = await res.json();
    const reply = typeof json?.data?.reply === "string" ? json.data.reply.trim() : "";
    if (!reply) throw new Error("Empty reply");
    const suggestions = Array.isArray(json.data.suggestions)
      ? json.data.suggestions.filter((s: unknown) => typeof s === "string").slice(0, 3)
      : [];
    return NextResponse.json({ reply, suggestions });
  } catch (err) {
    console.error("Bhoju chat failed:", err instanceof Error ? err.message : err);
    return fail("Bhoju couldn't reply just now. Please try again.", 502);
  }
}
