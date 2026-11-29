import { NextResponse } from "next/server";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.6-flash";
const MAX_MESSAGE = 500;
const LIMIT = 10;
const WINDOW_MS = 60_000;

// Best-effort limit, kept per server instance. Also cap the key's quota in Google's console.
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

const SYSTEM = `You are Bhoju, the 3D food buddy on freshbhoj.com. FreshBhoj is a reel-based food discovery and delivery platform ("Your Feed is Now Your Menu").
Facts you know:
- People discover meals through short reels from restaurants, cloud kitchens, home chefs, dhabas, cafes and tiffin services, and order from what they watch.
- Kitchens are verified in person (hygiene and quality).
- FreshBhoj is pre-launch. Visitors can pre-register at /pre-register. Kitchen partners can sign in at /partner/login.
- Bhoj Fit, at /bhojfit, offers calorie and protein targets with macros on meals.
Never invent prices, dates, offers, cities or order status. If you do not know, say so and point to /contact-us.
Only help with food and FreshBhoj. Reply in 2-3 short sentences, in English, or in Hinglish if the user writes in Hindi or Hinglish.`;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return fail("Bhoju's chat is not switched on yet. Please check back soon.", 503);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (isRateLimited(ip)) return fail("Too many messages. Please wait a minute.", 429);

  const body = await req.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, MAX_MESSAGE) : "";
  if (!message) return fail("Please type a message.", 400);

  const history: { role: string; parts: { text: string }[] }[] = (Array.isArray(body.history) ? body.history.slice(-6) : [])
    .filter((m: { text?: unknown }) => typeof m?.text === "string" && m.text)
    .map((m: { role?: string; text: string }) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.text.slice(0, MAX_MESSAGE) }],
    }));

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [...history, { role: "user", parts: [{ text: message }] }],
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}`);
    const data = await res.json();
    const reply = (data.candidates?.[0]?.content?.parts ?? [])
      .map((p: { text?: string }) => p.text ?? "")
      .join("")
      .trim();
    if (!reply) throw new Error("Empty reply");
    return NextResponse.json({ reply });
  } catch (err) {
    console.error("Bhoju chat failed:", err instanceof Error ? err.message : err);
    return fail("Bhoju couldn't reply just now. Please try again.", 502);
  }
}
