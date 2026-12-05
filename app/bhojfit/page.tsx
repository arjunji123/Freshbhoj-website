import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight, Target, Calculator, SlidersHorizontal, UtensilsCrossed, BadgeCheck, Gauge, Droplets,
  CalendarSync, Plus, type LucideIcon,
} from "lucide-react";
import { Navbar, Footer } from "../Components";
import FitCalculator from "./FitCalculator";
import BhojFitIcon from "../Components/BhojFitIcon";
import { getTopFitMeal, type FitMeal } from "../../lib/publicApi";
import { BhojuText } from "../Components/bhoju_brand";

const TITLE = "Bhoj Fit: Eat to Your Goal";
const DESCRIPTION =
  "Bhoj Fit is the FreshBhoj section for people who train or just want to eat well. Set a goal, get your daily calorie and protein target, and order macro-counted meals from verified kitchens.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "https://freshbhoj.com/bhojfit" },
  openGraph: {
    title: `${TITLE} | FreshBhoj`,
    description: DESCRIPTION,
    url: "https://freshbhoj.com/bhojfit",
    siteName: "FreshBhoj",
    images: [{ url: "https://freshbhoj.com/og-image.jpg", width: 1200, height: 630 }],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | FreshBhoj`,
    description: DESCRIPTION,
    images: ["https://freshbhoj.com/og-image.jpg"],
  },
};

const serif = { fontFamily: "var(--font-instrument), Georgia, serif", fontStyle: "italic" as const, fontWeight: 400 };

const STEPS = [
  { n: "01", icon: Target, title: "Pick your goal", text: "Muscle gain, fat loss or stay balanced. Bhoj Fit shapes everything around it." },
  { n: "02", icon: Calculator, title: "Get your daily target", text: "Tell us your weight, height, age and activity. We work out your calories and protein." },
  { n: "03", icon: UtensilsCrossed, title: "Order meals that fit", text: "Every meal shows its macros, so you can hit your numbers without the guesswork." },
] as const;

const FEATURES: { icon: LucideIcon; title: string; text: string; big?: boolean }[] = [
  { icon: Target, title: "Goal picker", text: "Choose Muscle gain, Fat loss or Stay balanced. Your targets, filters and picks follow your goal.", big: true },
  { icon: Calculator, title: "Personal daily target", text: "A calorie and protein target built from your own body and activity." },
  { icon: SlidersHorizontal, title: "Macro filters", text: "Narrow the menu in one tap." },
  { icon: UtensilsCrossed, title: "Macro-counted meals", text: "Calories, protein, carbs and fat on every card. No hunting for numbers.", big: true },
  { icon: BadgeCheck, title: "Bhoj Fit kitchens", text: "Kitchens ranked by protein, so the best high-protein food is at the top." },
  { icon: Gauge, title: "Live cart meter", text: "See how your cart adds up against your daily target before you pay." },
  { icon: Droplets, title: "Hydration tracker", text: "Log your water through the day and stay on track." },
  { icon: CalendarSync, title: "Weekly Bhoj Fit meal plans", text: "Subscribe to a week of meals planned around your goal. Pause or skip any day.", big: true },
];

const FAQ = [
  { q: "Who is Bhoj Fit for?", a: "Anyone who trains, plays a sport, or simply wants to eat healthier. You do not need to follow a strict diet. Bhoj Fit just makes the nutrition on your plate easy to see." },
  { q: "How is my daily target calculated?", a: "We use the Mifflin-St Jeor formula for your resting energy, scale it for your activity level, then adjust for your goal. Protein is set between 1.6 and 2.2 g per kg of body weight depending on the goal. It is an estimate, and you can adjust it in the app." },
  { q: "Are the macros on each meal accurate?", a: "Kitchens add nutrition for each dish, and FreshBhoj AI helps estimate calories, protein, carbs and fat. Treat the numbers as a close guide rather than a lab result." },
  { q: "Can I find vegetarian options?", a: "Yes. Switch on the Veg only filter and combine it with High protein or Under 400 kcal." },
  { q: "Is Bhoj Fit free to use?", a: "Bhoj Fit is part of the FreshBhoj app. You pay for the meals you order and any meal plan you subscribe to. Pre-register to hear when the app launches in your city." },
  { q: "Is this medical advice?", a: "No. Bhoj Fit gives general guidance. If you have a medical condition, are pregnant, or are under 18, please speak to a doctor or dietitian first." },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

function Accent({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block pr-[0.14em] -mr-[0.14em] bg-gradient-to-r from-[#5EE6D0] to-[#FFC21A] bg-clip-text text-transparent">
      <span style={serif}>{children}</span>
    </span>
  );
}

/** Real top-protein dish from the live menu (GET /meals/fit). Falls back to the brand mark when none is available. */
function SampleCard({ meal }: { meal: FitMeal | null }) {
  if (!meal) {
    return (
      <div className="relative w-full max-w-sm mx-auto flex items-center justify-center py-10" aria-hidden>
        <div className="absolute -inset-6 rounded-[3rem] bg-[#34C98A]/25 blur-3xl" />
        <BhojFitIcon size={160} />
      </div>
    );
  }
  const { calories, proteinG, carbsG, fatG } = meal.nutrition;
  const macros = [
    { label: "Protein", v: proteinG, tone: "bg-[#12865F]" },
    { label: "Carbs", v: carbsG, tone: "bg-[#FFC21A]" },
    { label: "Fat", v: fatG, tone: "bg-[#0C4A38]" },
  ].filter((m): m is { label: string; v: number; tone: string } => m.v != null);
  const maxMacro = Math.max(1, ...macros.map((m) => m.v));
  return (
    <div className="relative w-full max-w-sm mx-auto">
      <div className="absolute -inset-6 rounded-[3rem] bg-[#34C98A]/25 blur-3xl" aria-hidden />
      <div className="relative rounded-[2rem] bg-white text-[#0D1B1E] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.6)] overflow-hidden">
        <div className="relative h-36 bg-[linear-gradient(135deg,#2BBE82,#12865F_55%,#0C4A38)] overflow-hidden">
          {meal.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={meal.image} alt={meal.name} className="absolute inset-0 w-full h-full object-cover" />
          ) : null}
        </div>
        <div className="p-5">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h3 className="font-extrabold text-lg leading-tight">{meal.name}</h3>
              {meal.kitchen?.name ? (
                <p className="text-xs text-slate-500 mt-1 inline-flex items-center gap-1">
                  {meal.kitchen.isVerified ? <BadgeCheck size={13} className="text-[#1E7BD8]" /> : null} {meal.kitchen.name}
                </p>
              ) : null}
            </div>
            {calories != null ? (
              <span className="shrink-0 flex flex-col items-center justify-center w-20 h-20 rounded-full border-4 border-[#12865F]/20 leading-none">
                <span className="text-lg font-extrabold">{calories}</span>
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">kcal</span>
              </span>
            ) : null}
          </div>
          <ul className="grid gap-2.5">
            {macros.map((m) => (
              <li key={m.label} className="flex items-center gap-3 text-sm">
                <span className="w-14 font-bold text-slate-600">{m.label}</span>
                <span className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden"><span className={`block h-full rounded-full ${m.tone}`} style={{ width: `${(m.v / maxMacro) * 100}%` }} /></span>
                <span className="w-10 text-right font-extrabold">{m.v}g</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export const revalidate = 300;

export default async function FitPage() {
  const topMeal = await getTopFitMeal();
  return (
    <main className="font-sans bg-[#F3F8F8]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden bg-[#0D1B1E] text-white pt-32 pb-20 lg:pt-40 lg:pb-28">
        <div className="pointer-events-none absolute -top-40 -left-24 w-[640px] h-[640px] rounded-full bg-[#12865F]/50 blur-[130px] animate-[drift_16s_ease-in-out_infinite]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.14] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:30px_30px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
        <div className="relative max-w-7xl mx-auto px-6 grid lg:grid-cols-[1.1fr_0.9fr] gap-14 lg:gap-8 items-center">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <BhojFitIcon size={64} />
              <span className="text-3xl font-extrabold"><BhojuText fitClassName="text-[#C6F432]">Bhoj Fit</BhojuText></span>
            </div>
            <h1 className="font-extrabold text-5xl sm:text-6xl lg:text-7xl leading-[1.02] tracking-[-0.03em] mb-6">
              <span className="sr-only">Bhoj Fit: </span>
              Eat for the goal<br />you are <Accent>training for.</Accent>
            </h1>
            <p className="text-white/80 text-lg lg:text-xl leading-relaxed max-w-xl mb-8">
              Bhoj Fit is the part of the FreshBhoj app for people who train or simply want to eat well. Know your daily target, see the macros on every meal and order from verified kitchens.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
              <Link
                href="/pre-register?type=foodie"
                className="group inline-flex items-center justify-center gap-3 h-14 pl-8 pr-2 rounded-full bg-white text-[#0D1B1E] font-extrabold text-base lg:text-lg shadow-[0_20px_50px_-15px_rgba(0,0,0,0.6)] hover:scale-[1.03] active:scale-95 transition-transform"
              >
                Pre-Register for the App
                <span className="w-10 h-10 rounded-full flex items-center justify-center text-white group-hover:rotate-45 transition-transform" style={{ background: "linear-gradient(135deg,#2BBE82,#0C4A38)" }}>
                  <ArrowUpRight size={20} />
                </span>
              </Link>
              <a
                href="#target"
                className="inline-flex items-center justify-center h-14 px-8 rounded-full border border-white/35 bg-white/10 text-white font-bold text-base lg:text-lg hover:bg-white/20 hover:scale-[1.03] active:scale-95 transition-all"
              >
                Try the calculator
              </a>
            </div>
          </div>
          <SampleCard meal={topMeal} />
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="relative py-20 lg:py-28">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-12 lg:mb-16">
            <h2 className="text-4xl md:text-5xl font-extrabold text-[#0D1B1E] leading-tight">
              How Bhoj Fit works: three steps to <span className="inline-block pr-[0.14em] -mr-[0.14em] bg-gradient-to-r from-[#34C98A] via-[#12865F] to-[#0C4A38] bg-clip-text text-transparent"><span style={serif}>meals that fit.</span></span>
            </h2>
          </div>
          <ol className="grid md:grid-cols-3 gap-5 lg:gap-6">
            {STEPS.map(({ n, icon: Icon, title, text }) => (
              <li key={n} className="relative rounded-[2rem] bg-white border border-[#12865F]/10 p-7 shadow-[0_24px_60px_-40px_rgba(18, 134, 95,0.6)] overflow-hidden">
                <span className="absolute -top-3 right-4 text-8xl font-extrabold text-[#12865F]/[0.07] leading-none select-none" aria-hidden>{n}</span>
                <span className="relative w-12 h-12 rounded-2xl text-white flex items-center justify-center mb-5" style={{ background: "linear-gradient(135deg,#2BBE82,#0C4A38)" }}><Icon size={22} /></span>
                <h3 className="relative text-xl font-extrabold text-[#0D1B1E] mb-2">{title}</h3>
                <p className="relative text-slate-600 leading-relaxed">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="relative bg-[#0D1B1E] text-white py-20 lg:py-28 overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[480px] rounded-full bg-[#12865F]/30 blur-[140px]" />
        <div className="relative max-w-7xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-12 lg:mb-16">
            <h2 className="text-4xl md:text-5xl font-extrabold leading-tight">
              Everything you need to <Accent>eat on target.</Accent>
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
            {FEATURES.map(({ icon: Icon, title, text, big }) => (
              <div
                key={title}
                className={`group relative rounded-3xl p-6 lg:p-7 border border-white/10 transition-all duration-300 hover:-translate-y-1 hover:border-[#5EE6D0]/40 ${
                  big ? "sm:col-span-2 bg-gradient-to-br from-[#2BBE82]/40 via-[#12865F]/30 to-[#0C4A38]/40" : "bg-white/[0.04]"
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-white/10 group-hover:bg-[#FFC21A] group-hover:text-[#0D1B1E] text-[#5EE6D0] flex items-center justify-center mb-5 transition-colors">
                  <Icon size={22} strokeWidth={2.2} />
                </div>
                <h3 className="font-extrabold text-lg lg:text-xl mb-2">{title}</h3>
                <p className="text-white/65 text-sm lg:text-base leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Calculator */}
      <section id="target" className="py-20 lg:py-28">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-10 lg:mb-14">
            <h2 className="text-4xl md:text-5xl font-extrabold text-[#0D1B1E] leading-tight mb-4">
              Know your numbers in{" "}
              <span className="inline-block pr-[0.14em] -mr-[0.14em] bg-gradient-to-r from-[#34C98A] via-[#12865F] to-[#0C4A38] bg-clip-text text-transparent"><span style={serif}>ten seconds.</span></span>
            </h2>
            <p className="text-slate-600 text-lg">This is the same calculation Bhoj Fit runs inside the app. Nothing you enter here is saved.</p>
          </div>
          <FitCalculator />
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="pb-20 lg:pb-28">
        <div className="max-w-3xl mx-auto px-6">
          <div className="text-center mb-10">
            <h2 className="text-4xl md:text-5xl font-extrabold text-[#0D1B1E] leading-tight">Good to know</h2>
          </div>
          <div className="grid gap-3">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-2xl bg-white border border-[#12865F]/10 px-6 py-5 open:shadow-[0_20px_50px_-35px_rgba(18, 134, 95,0.7)]">
                <summary className="flex items-center justify-between gap-4 cursor-pointer list-none font-extrabold text-[#0D1B1E] [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <Plus size={20} className="shrink-0 text-[#12865F] transition-transform group-open:rotate-45" />
                </summary>
                <p className="text-slate-600 leading-relaxed mt-3">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="px-6 pb-20 lg:pb-28">
        <div className="relative max-w-6xl mx-auto overflow-hidden rounded-[2.5rem] lg:rounded-[3.5rem] bg-[linear-gradient(150deg,#2BBE82_0%,#12865F_45%,#0C4A38_100%)] text-white text-center px-6 py-14 lg:py-20">
          <h2 className="relative text-4xl md:text-6xl font-extrabold leading-[1.05] mb-4">
            Your goal. Your meals. <span className="text-[#FFC21A]" style={serif}>Your target.</span>
          </h2>
          <p className="relative text-white/85 text-lg max-w-xl mx-auto mb-8">Pre-register to get early access and a ₹100 wallet credit when FreshBhoj launches in your city.</p>
          <Link
            href="/pre-register?type=foodie"
            className="relative group inline-flex items-center justify-center gap-3 h-14 pl-8 pr-2 rounded-full bg-white text-[#0D1B1E] font-extrabold text-lg shadow-[0_20px_50px_-15px_rgba(0,0,0,0.45)] hover:scale-[1.03] active:scale-95 transition-transform"
          >
            Pre-Register Now
            <span className="w-10 h-10 rounded-full flex items-center justify-center text-white group-hover:rotate-45 transition-transform" style={{ background: "linear-gradient(135deg,#2BBE82,#0C4A38)" }}>
              <ArrowUpRight size={20} />
            </span>
          </Link>
        </div>
      </section>

      <Footer />
    </main>
  );
}
