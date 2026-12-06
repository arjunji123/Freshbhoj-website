import type { ReactNode } from "react";

/**
 * Tiny, SAFE markdown renderer for admin-edited legal text. It builds React elements only (React escapes every string),
 * never uses dangerouslySetInnerHTML, and treats raw HTML such as <script> as plain text. Supported: ## / ### headings,
 * paragraphs, "-" / "*" bullets, "1." lists, **bold**, *italic*, `code`, and [links](https://, mailto:, tel:, or /path).
 */
const SAFE_HREF = /^(https?:\/\/|mailto:|tel:|\/(?!\/))/i;

export function inline(text: string, keyPrefix = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*([^*\n]+)\*|_([^_\n]+)_)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const key = `${keyPrefix}-${n++}`;
    if (m[2] ?? m[3]) out.push(<strong key={key}>{inline(m[2] ?? m[3], key)}</strong>);
    else if (m[4]) out.push(<code key={key} className="rounded bg-black/5 px-1 py-0.5 text-[0.92em]">{m[4]}</code>);
    else if (m[5]) {
      const href = m[6];
      if (SAFE_HREF.test(href)) {
        const external = /^https?:/i.test(href);
        out.push(
          <a key={key} href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="font-semibold underline underline-offset-2">
            {inline(m[5], key)}
          </a>,
        );
      } else out.push(m[5]);
    } else out.push(<em key={key}>{inline(m[7] ?? m[8], key)}</em>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export interface MdBlock {
  type: "h2" | "h3" | "p" | "ul" | "ol";
  text?: string;
  items?: string[];
}

export function parseMarkdown(src: string): MdBlock[] {
  const blocks: MdBlock[] = [];
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  let para: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;
  const flushPara = () => {
    if (para.length) blocks.push({ type: "p", text: para.join("\n") });
    para = [];
  };
  const flushList = () => {
    if (list) blocks.push({ type: list.type, items: list.items });
    list = null;
  };
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    let m: RegExpExecArray | null;
    if (!line.trim()) {
      flushPara();
      flushList();
    } else if ((m = /^#{1,2}\s+(.+?)\s*#*$/.exec(line))) {
      flushPara();
      flushList();
      blocks.push({ type: "h2", text: m[1] });
    } else if ((m = /^#{3,6}\s+(.+?)\s*#*$/.exec(line))) {
      flushPara();
      flushList();
      blocks.push({ type: "h3", text: m[1] });
    } else if ((m = /^\s{0,3}[-*+]\s+(.+)$/.exec(line))) {
      flushPara();
      if (list?.type !== "ul") {
        flushList();
        list = { type: "ul", items: [] };
      }
      list.items.push(m[1]);
    } else if ((m = /^\s{0,3}\d+[.)]\s+(.+)$/.exec(line))) {
      flushPara();
      if (list?.type !== "ol") {
        flushList();
        list = { type: "ol", items: [] };
      }
      list.items.push(m[1]);
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  return blocks;
}

export function Markdown({ source, className, headingClassName, pClassName }: { source: string; className?: string; headingClassName?: string; pClassName?: string }) {
  const blocks = parseMarkdown(source);
  return (
    <div className={className}>
      {blocks.map((b, i) => {
        const k = `b${i}`;
        if (b.type === "h2") return <h2 key={k} className={headingClassName ?? "mt-6 text-lg font-bold"}>{inline(b.text!, k)}</h2>;
        if (b.type === "h3") return <h3 key={k} className={headingClassName ? `${headingClassName} text-base` : "mt-4 text-base font-bold"}>{inline(b.text!, k)}</h3>;
        if (b.type === "ul") return <ul key={k} className="mt-2 list-disc space-y-1 pl-5">{b.items!.map((t, j) => <li key={j}>{inline(t, `${k}-${j}`)}</li>)}</ul>;
        if (b.type === "ol") return <ol key={k} className="mt-2 list-decimal space-y-1 pl-5">{b.items!.map((t, j) => <li key={j}>{inline(t, `${k}-${j}`)}</li>)}</ol>;
        return <p key={k} className={pClassName ?? "mt-2 whitespace-pre-line"}>{inline(b.text!, k)}</p>;
      })}
    </div>
  );
}
