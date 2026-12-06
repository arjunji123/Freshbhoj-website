"use client";

import { useEffect, useMemo, useState } from "react";
import { History, RotateCcw, Save, Undo2 } from "lucide-react";
import { legalApi, type LegalDoc } from "../../../../lib/admin/api/platform";
import { adminCache, useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { formatDateTime } from "../../../../lib/admin/format";
import { Markdown } from "../../../../lib/markdown";
import { Button, Card, ConfirmDialog, ErrorState, FormField, Input, Skeleton, Tabs, Textarea } from "../../_ui";

const DOCS = [
  { id: "terms", label: "Terms of Service" },
  { id: "privacy", label: "Privacy Policy" },
  { id: "refund", label: "Refund policy" },
  { id: "content", label: "Content policy" },
];
const MAX = 60000;

export default function LegalTab() {
  const [key, setKey] = useState("terms");
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-[#5B6B65]">
        Edit the legal text shown on the website and in the apps. Write in markdown: start each section with <code>## Heading</code>. Raw HTML is never rendered. Until you save, the built-in text is used.
      </p>
      <Tabs items={DOCS} value={key} onChange={setKey} ariaLabel="Legal documents" />
      <Editor key={key} docKey={key} />
    </div>
  );
}

function Editor({ docKey }: { docKey: string }) {
  const q = useAdminQuery<LegalDoc>(`legal/${docKey}`, (s) => legalApi.get(docKey, s), { staleTime: 0 });
  if (q.isLoading) return <Skeleton className="h-96 w-full" />;
  if (!q.data) return <Card><ErrorState message={q.error?.message} onRetry={() => void q.refetch()} /></Card>;
  return <EditorForm key={`${q.data.version}-${q.data.edited}`} docKey={docKey} doc={q.data} refetch={() => void q.refetch()} />;
}

function EditorForm({ docKey, doc, refetch }: { docKey: string; doc: LegalDoc; refetch: () => void }) {
  const [title, setTitle] = useState(doc.title);
  const [body, setBody] = useState(doc.body);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [confirmReset, setConfirmReset] = useState(false);
  const [restoreId, setRestoreId] = useState<string | null>(null);

  const apply = () => {
    adminCache.invalidate("legal");
    refetch();
  };
  const save = useAdminMutation((v: { t: string; b: string; ver: number }) => legalApi.save(docKey, { title: v.t, body: v.b, expectedVersion: v.ver }), { successMessage: "Legal text saved and live", onSuccess: apply });
  const restore = useAdminMutation((id: string) => legalApi.restore(docKey, id), { successMessage: "Version restored", onSuccess: apply });
  const reset = useAdminMutation(() => legalApi.reset(docKey), { successMessage: "Back to the built-in text", onSuccess: apply });

  const dirty = title !== doc.title || body !== doc.body;
  const errs = useMemo(() => ({
    title: !title.trim() ? "Add a title" : null,
    body: !body.trim() ? "The text cannot be empty" : body.length > MAX ? `Max ${MAX.toLocaleString()} characters` : null,
  }), [title, body]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
      <Card
        title={doc.edited ? `Editing (version ${doc.version})` : "Editing (built-in text, not customised yet)"}
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant={view === "edit" ? "primary" : "secondary"} onClick={() => setView("edit")}>Edit</Button>
            <Button size="sm" variant={view === "preview" ? "primary" : "secondary"} onClick={() => setView("preview")}>Preview</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <FormField label="Title" error={errs.title}>{({ id, invalid }) => <Input id={id} value={title} maxLength={120} invalid={invalid} onChange={(e) => setTitle(e.target.value)} />}</FormField>
          {view === "edit" ? (
            <FormField label="Text (markdown)" error={errs.body} hint={`${body.length.toLocaleString()}/${MAX.toLocaleString()}. Supports ## headings, - bullets, **bold**, *italic* and [links](https://...).`}>
              {({ id, invalid }) => <Textarea id={id} rows={20} value={body} invalid={invalid} onChange={(e) => setBody(e.target.value)} className="font-mono text-[13px]" spellCheck />}
            </FormField>
          ) : (
            <div className="min-h-[200px] rounded-xl border border-[#E6ECE9] bg-white p-5" aria-label="Preview">
              <h3 className="text-xl font-extrabold">{title}</h3>
              <Markdown source={body} className="mt-3 text-[14px] leading-relaxed text-[#3D4D47]" />
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              {dirty && <Button size="sm" variant="ghost" leftIcon={<Undo2 className="h-4 w-4" />} onClick={() => { setTitle(doc.title); setBody(doc.body); }}>Discard changes</Button>}
              {doc.edited && <Button perm="platform:delete" size="sm" variant="dangerSoft" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={() => setConfirmReset(true)}>Use built-in text</Button>}
            </div>
            <Button perm="platform:write" variant="primary" leftIcon={<Save className="h-4 w-4" />} loading={save.loading} disabled={!dirty || !!errs.title || !!errs.body} onClick={() => save.mutate({ t: title.trim(), b: body, ver: doc.version })}>
              Save and publish
            </Button>
          </div>
          <p className="text-[12.5px] text-[#8A9791]">The website refreshes within about 5 minutes; apps pick it up the next time the screen opens.</p>
        </div>
      </Card>

      <Card title={<span className="inline-flex items-center gap-2"><History className="h-4 w-4 text-[#12865F]" />Saved versions</span>}>
        {doc.revisions.length === 0 ? (
          <p className="text-[13px] text-[#6B7A74]">No saved versions yet. The last 20 are kept.</p>
        ) : (
          <ul className="divide-y divide-[#EEF2F0]">
            {doc.revisions.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0 text-[13px]">
                  <div className="font-semibold">Version {r.version}{r.version === doc.version && <span className="ml-1.5 rounded-full bg-[#E6F6EF] px-2 py-0.5 text-[11px] text-[#0C6446]">live</span>}</div>
                  <div className="truncate text-[12px] text-[#8A9791]">{formatDateTime(r.createdAt)}</div>
                </div>
                {r.version !== doc.version && <Button perm="platform:write" size="sm" variant="secondary" disabled={dirty} title={dirty ? "Save or discard your edits first" : undefined} onClick={() => setRestoreId(r.id)}>Restore</Button>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog open={confirmReset} onClose={() => setConfirmReset(false)} tone="danger" title="Go back to the built-in text?" confirmLabel="Use built-in text" description="Your edited text and its saved versions are removed and the original wording is shown again on the website and in the apps." onConfirm={async () => { await reset.mutateAsync(undefined as never); setConfirmReset(false); }} />
      <ConfirmDialog open={!!restoreId} onClose={() => setRestoreId(null)} title="Restore this version?" confirmLabel="Restore and publish" description="It is saved as a new version and goes live straight away." onConfirm={async () => { if (restoreId) await restore.mutateAsync(restoreId); setRestoreId(null); }} />
    </div>
  );
}
