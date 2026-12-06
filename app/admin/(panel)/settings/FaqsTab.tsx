"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Download, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { faqApi, type Faq, type FaqInput, type FaqList } from "../../../../lib/admin/api/settings";
import { adminDownload } from "../../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useUrlState } from "../../../../lib/admin/useUrlState";
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, FormField, IconButton, Input, Modal, Select, Skeleton, StatusBadge, Switch, Textarea, useToast, cn } from "../../_ui";

const pretty = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

function FaqForm({ faq, categories, onClose }: { faq: Faq | null; categories: string[]; onClose: () => void }) {
  const [v, setV] = useState({ category: faq?.category ?? categories[0] ?? "GENERAL", question: faq?.question ?? "", answer: faq?.answer ?? "", isActive: faq?.isActive ?? true });
  const [touched, setTouched] = useState(false);
  const save = useAdminMutation(
    (dto: FaqInput) => (faq ? faqApi.update(faq.id, dto) : faqApi.create(dto)),
    { successMessage: faq ? "FAQ updated" : "FAQ added", invalidate: ["faqs"], onSuccess: onClose },
  );
  const errs = {
    category: v.category.trim().length < 2 ? "At least 2 characters" : v.category.trim().length > 40 ? "Max 40 characters" : null,
    question: v.question.trim().length < 5 ? "At least 5 characters" : v.question.length > 300 ? "Max 300 characters" : null,
    answer: v.answer.trim().length < 2 ? "Write an answer" : v.answer.length > 4000 ? "Max 4000 characters" : null,
  };
  const bad = Object.values(errs).some(Boolean);
  const submit = () => {
    setTouched(true);
    if (!bad) save.mutate({ category: v.category.trim(), question: v.question.trim(), answer: v.answer.trim(), isActive: v.isActive });
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={faq ? "Edit FAQ" : "New FAQ"}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={save.loading} onClick={submit}>{faq ? "Save changes" : "Add FAQ"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Category" hint="Pick an existing one or type a new name. Stored in capitals, e.g. DELIVERY." error={touched ? errs.category : null}>
          {({ id, invalid }) => (
            <>
              <Input id={id} list="faq-cats" invalid={invalid} value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} maxLength={40} />
              <datalist id="faq-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            </>
          )}
        </FormField>
        <FormField label="Question" error={touched ? errs.question : null}>
          {({ id, invalid }) => <Input id={id} invalid={invalid} value={v.question} onChange={(e) => setV({ ...v, question: e.target.value })} maxLength={300} autoFocus />}
        </FormField>
        <FormField label="Answer" hint={`${v.answer.length}/4000`} error={touched ? errs.answer : null}>
          {({ id, invalid }) => <Textarea id={id} invalid={invalid} rows={6} value={v.answer} onChange={(e) => setV({ ...v, answer: e.target.value })} maxLength={4000} />}
        </FormField>
        <Switch checked={v.isActive} onChange={(isActive) => setV({ ...v, isActive })} label="Visible in the app" description="Turn off to hide it without deleting." />
        {!faq && <p className="text-[12.5px] text-[#8A9791]">New FAQs are added at the end of their category. Reorder them afterwards with the arrows.</p>}
      </div>
    </Modal>
  );
}

export default function FaqsTab() {
  const url = useUrlState();
  const cat = url.get("cat") ?? "";
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Faq | "new" | null>(null);
  const [del, setDel] = useState<Faq | null>(null);
  const toast = useToast();
  // Every FAQ is fetched once (max 100) so reordering and category counts are exact; filtering is client-side.
  const q = useAdminQuery<FaqList>("faqs", (s) => faqApi.list({ limit: 100, sort: "category", order: "asc" }, s));
  const items = useMemo(() => [...(q.data?.items ?? [])].sort((a, b) => a.category.localeCompare(b.category) || a.sortOrder - b.sortOrder), [q.data]);
  const categories = useMemo(() => [...new Set(items.map((f) => f.category))], [items]);

  const remove = useAdminMutation((f: Faq) => faqApi.remove(f.id), { successMessage: "FAQ deleted", invalidate: ["faqs"] });
  const toggle = useAdminMutation((f: Faq) => faqApi.update(f.id, { isActive: !f.isActive }), { invalidate: ["faqs"], successMessage: (_r, f) => (f.isActive ? "FAQ hidden" : "FAQ visible") });
  const reorder = useAdminMutation((ids: string[]) => faqApi.reorder(ids), { invalidate: ["faqs"] });

  const move = (f: Faq, dir: -1 | 1) => {
    const group = items.filter((x) => x.category === f.category);
    const i = group.findIndex((x) => x.id === f.id);
    const j = i + dir;
    if (j < 0 || j >= group.length) return;
    const next = [...group];
    [next[i], next[j]] = [next[j], next[i]];
    const order = new Map(next.map((x, idx) => [x.id, idx * 10]));
    // Optimistic: reflect the new order immediately, the invalidate then confirms it.
    q.mutate((cur) => cur && { ...cur, items: cur.items.map((x) => (order.has(x.id) ? { ...x, sortOrder: order.get(x.id)! } : x)) }, { revalidate: false });
    reorder.mutateAsync(next.map((x) => x.id)).catch(() => void q.refetch());
  };

  const needle = search.trim().toLowerCase();
  const visible = items.filter((f) => (!cat || f.category === cat) && (!needle || f.question.toLowerCase().includes(needle) || f.answer.toLowerCase().includes(needle)));
  const shownCats = categories.filter((c) => visible.some((f) => f.category === c));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 sm:max-w-[340px]">
          <Input leftIcon={<Search />} placeholder="Search questions…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search FAQs" />
        </div>
        <div className="sm:w-[200px]">
          <Select aria-label="Category" value={cat} onChange={(e) => url.set({ cat: e.target.value || null })} options={[{ value: "", label: `All categories (${items.length})` }, ...categories.map((c) => ({ value: c, label: `${pretty(c)} (${items.filter((f) => f.category === c).length})` }))]} />
        </div>
        <div className="flex gap-2 sm:ml-auto">
          <Button leftIcon={<Download className="h-4 w-4" />} onClick={() => adminDownload("/admin/content/faqs", { category: cat || undefined }, "faqs.csv").catch((e) => toast.error(e.message))}>Export CSV</Button>
          <Button perm="content:write" variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setEditing("new")}>New FAQ</Button>
        </div>
      </div>

      {q.data?.usingBuiltInDefaults && (
        <div className="rounded-xl border border-[#F2D68A] bg-[#FFF8E5] px-4 py-3 text-[13px] text-[#6B4A00]">
          No FAQs are stored yet, so the app shows its built-in set. Adding your first FAQ here switches the app to your own list.
        </div>
      )}

      {q.isLoading ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[84px] w-full" />)}</div>
      ) : !q.data ? (
        <Card><ErrorState message={q.error?.message} onRetry={() => void q.refetch()} /></Card>
      ) : visible.length === 0 ? (
        <Card><EmptyState title={items.length ? "No FAQs match" : "No FAQs yet"} description={items.length ? "Try another search or category." : "Add the questions customers ask most."} action={!items.length && <Button perm="content:write" variant="primary" onClick={() => setEditing("new")}>New FAQ</Button>} /></Card>
      ) : (
        shownCats.map((c) => {
          const group = items.filter((f) => f.category === c);
          return (
            <Card key={c} title={<span>{pretty(c)} <span className="ml-1 font-normal text-[#8A9791]">{group.length}</span></span>} padded={false} className={cn(q.isFetching && "opacity-90")}>
              <ul className="divide-y divide-[#EEF2F0]">
                {visible.filter((f) => f.category === c).map((f) => {
                  const idx = group.findIndex((x) => x.id === f.id);
                  return (
                    <li key={f.id} className="flex items-start gap-2 px-3 py-3 sm:gap-3 sm:px-5">
                      <div className="flex shrink-0 flex-col">
                        <IconButton perm="content:write" label="Move up" size="sm" disabled={idx === 0 || !!needle} onClick={() => move(f, -1)}><ArrowUp className="h-4 w-4" /></IconButton>
                        <IconButton perm="content:write" label="Move down" size="sm" disabled={idx === group.length - 1 || !!needle} onClick={() => move(f, 1)}><ArrowDown className="h-4 w-4" /></IconButton>
                      </div>
                      <button type="button" onClick={() => setEditing(f)} className="min-w-0 flex-1 rounded-md py-0.5 text-left">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-semibold text-[#0F1F1A]">{f.question}</span>
                          {!f.isActive && <StatusBadge status="INACTIVE" label="Hidden" />}
                        </span>
                        <span className="mt-1 line-clamp-2 block text-[13px] text-[#5B6B65]">{f.answer}</span>
                      </button>
                      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
                        <span className="hidden px-1 sm:block"><Switch perm="content:write" checked={f.isActive} onChange={() => toggle.mutate(f)} ariaLabel={`FAQ visible: ${f.question}`} /></span>
                        <IconButton perm="content:write" label="Edit" size="sm" onClick={() => setEditing(f)}><Pencil className="h-4 w-4" /></IconButton>
                        <IconButton perm="content:delete" label="Delete" size="sm" onClick={() => setDel(f)}><Trash2 className="h-4 w-4 text-[#D14343]" /></IconButton>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          );
        })
      )}
      {needle && visible.length > 0 && <p className="px-1 text-[12.5px] text-[#8A9791]">Reordering is disabled while searching.</p>}
      {q.data && q.data.meta.total > 100 && <p className="px-1 text-[12.5px] text-[#8A9791]">Showing the first 100 of {q.data.meta.total} FAQs.</p>}

      {editing && <FaqForm key={editing === "new" ? "new" : editing.id} faq={editing === "new" ? null : editing} categories={cat ? [cat, ...categories.filter((c) => c !== cat)] : categories} onClose={() => setEditing(null)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} tone="danger" title="Delete this FAQ?" description={del && <>“{del.question}” will be removed from the app. This cannot be undone.</>} confirmLabel="Delete FAQ" onConfirm={() => remove.mutateAsync(del!)} />
    </div>
  );
}
