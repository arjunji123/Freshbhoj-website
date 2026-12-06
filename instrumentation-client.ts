import { initBrowserSentry } from "./lib/sentryClient";

// Runs in the browser on every page load. Does nothing unless NEXT_PUBLIC_SENTRY_DSN is set.
initBrowserSentry();
