// Server-side error tracking. Does nothing (and imports nothing) unless SENTRY_DSN is set.
export async function register() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ init }, { sentryOptions }] = await Promise.all([import("@sentry/nextjs"), import("./lib/sentryClient")]);
  init(sentryOptions(dsn));
}

export async function onRequestError(...args: unknown[]) {
  if (!process.env.SENTRY_DSN) return;
  const { captureRequestError } = await import("@sentry/nextjs");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (captureRequestError as any)(...args);
}
