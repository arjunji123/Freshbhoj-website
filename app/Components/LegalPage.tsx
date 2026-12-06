import { Navbar, Footer } from "./index";
import { Markdown } from "../../lib/markdown";

export interface LegalSectionData {
  title: string;
  content: string[];
  bullets?: string[];
  /** Admin-edited text (markdown, rendered safely). When set it replaces content/bullets. */
  markdown?: string;
}

const gradientText = {
  background: "linear-gradient(169.21deg, #34C98A 9%, #12865F 77%, #0C4A38 100%)",
  WebkitBackgroundClip: "text" as const,
  WebkitTextFillColor: "transparent" as const,
  backgroundClip: "text" as const,
};

/** Shared shell for plain-English legal pages (same look as Terms and Privacy). */
export default function LegalPage({
  titleLead,
  titleAccent,
  intro,
  updated,
  sections,
  contactTitle,
  contactText,
  contactEmail,
}: {
  titleLead: string;
  titleAccent: string;
  intro: string;
  updated: string;
  sections: LegalSectionData[];
  contactTitle: string;
  contactText: string;
  contactEmail?: string | null;
}) {
  return (
    <div className="min-h-screen bg-white flex flex-col font-sans">
      <Navbar />
      <div className="w-full pt-36 md:pt-40 pb-4">
        <div className="w-full max-w-5xl mx-auto px-6">
          <h1 className="font-extrabold text-5xl md:text-6xl lg:text-7xl leading-tight tracking-tight mb-4">
            <span className="text-[#0D1B1E]">{titleLead} </span>
            <span className="inline-block" style={gradientText}>{titleAccent}</span>
          </h1>
          <p className="text-slate-600 text-base md:text-lg max-w-2xl mb-3">{intro}</p>
          <p className="text-slate-400 text-sm font-medium">Last Updated: {updated}</p>
        </div>
      </div>

      <main className="w-full max-w-5xl mx-auto px-6 py-14 flex-1">
        <div className="rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden divide-y divide-slate-100">
          {sections.map((section, idx) => (
            <div key={section.title} className="p-8 lg:p-12 flex flex-col gap-5">
              <h2 className="text-xl md:text-2xl font-bold tracking-tight">
                <span className="inline-block" style={gradientText}>{idx + 1}. {section.title}</span>
              </h2>
              {section.markdown !== undefined ? (
                <Markdown source={section.markdown} className="text-slate-600 text-sm md:text-base leading-relaxed [&_p]:mt-3 first:[&_p]:mt-0" />
              ) : null}
              {section.markdown === undefined && section.content.map((para, i) => (
                <p key={i} className="text-slate-600 text-sm md:text-base leading-relaxed">{para}</p>
              ))}
              {section.markdown === undefined && section.bullets ? (
                <ul className="flex flex-col gap-3 pl-2">
                  {section.bullets.map((item, i) => (
                    <li key={i} className="flex items-start gap-3 text-slate-600 text-sm md:text-base leading-relaxed">
                      <span className="mt-2 w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "linear-gradient(169.21deg, #34C98A 9%, #12865F 77%, #0C4A38 100%)" }} />
                      {item}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </div>

        <div className="mt-12 rounded-2xl bg-[#EEFBF4] border border-slate-100 p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="text-[#0D1B1E] font-extrabold text-lg md:text-xl mb-1">{contactTitle}</h3>
            <p className="text-slate-500 text-sm">{contactText}</p>
          </div>
          {contactEmail ? (
          <a
            href={`mailto:${contactEmail}`}
            className="inline-flex items-center gap-3 px-8 py-4 text-white font-bold rounded-xl transition-all hover:scale-105 active:scale-95 shadow-lg whitespace-nowrap"
            style={{ background: "linear-gradient(169.21deg, #34C98A 9%, #12865F 77%, #0C4A38 100%)" }}
          >
            Email us
          </a>
          ) : null}
        </div>
      </main>
      <Footer />
    </div>
  );
}
