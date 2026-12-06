import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets perf builds (e2e/perf, bundle analysis) write to their own folder without touching the dev server's .next
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // No console noise in production bundles (errors and warnings are kept for Sentry).
  compiler: { removeConsole: { exclude: ["error", "warn"] } },
  poweredByHeader: false,
  async headers() {
    return [
      // Unhashed files from /public: revalidate daily, serve stale while refreshing (hashed /_next/static is already immutable).
      { source: "/:file(.+\\.(?:png|jpg|jpeg|webp|avif|svg|ico|gif|woff2|mp4|webm))", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
    ];
  },
  async redirects() {
    return [
      // The Fit page was renamed to BhojFit; keep old links working.
      { source: "/fit", destination: "/bhojfit", permanent: true },
      // Pre-registration is gone: visitors now sign up. Partner login moved to the shared sign-in page.
      { source: "/pre-register", destination: "/signup", permanent: true },
      { source: "/partner/login", destination: "/signin", permanent: true },
    ];
  },
};

export default nextConfig;
