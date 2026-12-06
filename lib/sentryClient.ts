// Error tracking is OFF unless NEXT_PUBLIC_SENTRY_DSN (browser) / SENTRY_DSN (server) is set. With no DSN nothing is
// imported, initialised or sent. Events are scrubbed of tokens, phones, emails and OTPs (see sentryScrub.ts).
import { scrubSentryEvent } from "./sentryScrub";

export const SENTRY_BROWSER_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN || "";

type SentryModule = typeof import("@sentry/nextjs");
let ready: Promise<SentryModule | null> | null = null;

export function sentryOptions(dsn: string) {
  return {
    dsn,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE || 0),
    sendDefaultPii: false,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    beforeSend: (event: any) => scrubSentryEvent(event),
    beforeBreadcrumb: (b: { category?: string }) => (b.category === "console" || b.category === "ui.input" ? null : b),
  };
}

function load(): Promise<SentryModule | null> {
  if (!SENTRY_BROWSER_DSN || typeof window === "undefined") return Promise.resolve(null);
  ready ??= import("@sentry/nextjs").then((S) => {
    S.init(sentryOptions(SENTRY_BROWSER_DSN));
    return S;
  });
  return ready;
}

/** Initialise (lazily, only with a DSN). Safe to call many times. */
export function initBrowserSentry(): void {
  void load();
}

/** Report a caught/rendering error. No-op without a DSN. */
export function reportClientError(error: unknown): void {
  void load().then((S) => S?.captureException(error));
}
