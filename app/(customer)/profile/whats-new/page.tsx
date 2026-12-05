import type { Metadata } from "next";
import { WHATS_NEW, formatUpdateMonth } from "../../../../lib/whatsNew";
import { PageHeader } from "../../_account/ui";

export const metadata: Metadata = { title: "What’s New" };

export default function WhatsNewPage() {
  return (
    <div className="fb-rise max-w-3xl mx-auto">
      <PageHeader title="What’s New" subtitle="The story of FreshBhoj so far, from day one. Every update, month by month, newest first." back="/profile" />
      <ol className="relative">
        {WHATS_NEW.map((entry, i) => (
          <li key={entry.month} className="relative pl-9 pb-10 last:pb-0">
            <span aria-hidden className="absolute left-0 top-1.5 w-4 h-4 rounded-full border-4 border-white ring-2 ring-[#12865F]" style={{ background: i === 0 ? "#12865F" : "#CBD5E1" }} />
            {i < WHATS_NEW.length - 1 ? <span aria-hidden className="absolute left-[7px] top-7 bottom-0 w-0.5 bg-slate-200" /> : null}
            <div className="flex items-center gap-3 mb-1">
              <span className="text-xs font-extrabold uppercase tracking-widest text-slate-400">{formatUpdateMonth(entry.month)}</span>
              {i === 0 ? <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-[#12865F] text-white">Latest</span> : null}
            </div>
            <h2 className="text-xl font-extrabold text-[#0D1B1E] mb-4">{entry.headline}</h2>
            <ul className="flex flex-col gap-3">
              {entry.items.map((item) => (
                <li key={item.title} className="rounded-2xl bg-white border border-slate-200/70 p-4">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {/* Never print a "New" badge beside Bhoj Fit. */}
                    {/bhoj fit/i.test(item.title) ? null : (
                      <span className={`text-[11px] font-extrabold uppercase px-2 py-0.5 rounded-full ${item.tag === "new" ? "bg-[#EEFBF4] text-[#0C4A38]" : "bg-sky-50 text-sky-700"}`}>{item.tag === "new" ? "New" : "Better"}</span>
                    )}
                    <h3 className="font-extrabold text-[#0D1B1E]">{item.title}</h3>
                  </div>
                  <p className="text-slate-600 mt-1.5 leading-relaxed">{item.text}</p>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
