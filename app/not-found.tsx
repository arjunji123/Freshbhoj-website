import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center text-center px-6 bg-[#0D1B1E] text-white">
      <p className="text-sm font-bold tracking-widest text-[#FFC21A]">ERROR 404</p>
      <h1 className="mt-3 text-4xl sm:text-5xl font-extrabold">This page is off the menu</h1>
      <p className="mt-4 max-w-md text-white/70">The page you are looking for does not exist or may have moved. Let&apos;s get you back to something tasty.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="px-6 py-3 rounded-full bg-[#FFC21A] text-[#0D1B1E] font-bold hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Back to home</Link>
        <Link href="/explore" className="px-6 py-3 rounded-full border border-white/30 font-bold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Explore kitchens</Link>
      </div>
    </main>
  );
}
