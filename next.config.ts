import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
