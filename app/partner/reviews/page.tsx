"use client";

import { useCallback, useEffect, useState } from "react";
import { Star } from "lucide-react";
import { ApiError, kitchenProfileApi, kitchenReviewsApi, type KitchenReview, type ReviewSummary } from "../../../lib/kitchenApi";
import { Button, Card, ConfirmDialog, EmptyState, PageHeader, Spinner, TabBar, TextArea } from "../components/ui";

const PAGE_SIZE = 10;
const REPLY_MAX = 500;
const SORTS = [
  { key: "recent", label: "Newest" },
  { key: "lowest", label: "Lowest" },
  { key: "highest", label: "Highest" },
] as const;

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={14} className={n <= Math.round(value) ? "text-amber-400 fill-amber-400" : "text-slate-200"} />
      ))}
    </span>
  );
}

/** Public reply under one review: shows the reply with edit/delete, or a "Reply" form. */
function ReplyBox({ review, onChanged }: { review: KitchenReview; onChanged: (reply: KitchenReview["reply"]) => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review.reply?.text ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const trimmed = text.trim();
  const tooShort = trimmed.length < 2;

  const save = async () => {
    if (tooShort || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await kitchenReviewsApi.reply(review.id, trimmed);
      onChanged({ text: res.replyText ?? trimmed, at: res.replyAt ?? new Date().toISOString(), updatedAt: res.replyUpdatedAt, kitchenName: review.reply?.kitchenName ?? null });
      setEditing(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your reply, please try again");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    setError(null);
    try {
      await kitchenReviewsApi.deleteReply(review.id);
      onChanged(null);
      setText("");
      setEditing(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete your reply, please try again");
    } finally {
      setSaving(false);
      setConfirmDelete(false);
    }
  };

  if (editing) {
    return (
      <div className="mt-3" data-testid="reply-form">
        <label htmlFor={`reply-${review.id}`} className="sr-only">
          Your public reply
        </label>
        <TextArea
          id={`reply-${review.id}`}
          rows={3}
          maxLength={REPLY_MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Thank the customer or address their feedback. Your reply is public."
        />
        <div className="flex items-center justify-between mt-1.5">
          <span className={`text-[11px] font-semibold ${text.length >= REPLY_MAX ? "text-red-600" : "text-slate-400"}`}>
            {text.length}/{REPLY_MAX}
          </span>
          {error ? <span role="alert" className="text-xs font-semibold text-red-600">{error}</span> : null}
        </div>
        <div className="flex gap-2 mt-2">
          <Button onClick={save} loading={saving} disabled={tooShort} className="!px-4 !py-2">
            {review.reply ? "Save reply" : "Post reply"}
          </Button>
          <Button variant="outline" className="!px-4 !py-2" onClick={() => { setEditing(false); setText(review.reply?.text ?? ""); setError(null); }}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  if (review.reply) {
    return (
      <div className="mt-3 rounded-xl bg-slate-50 border border-slate-100 px-4 py-3" data-testid="reply-shown">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#12865F]">Your reply</p>
        <p className="text-sm text-slate-700 mt-1 whitespace-pre-wrap break-words">{review.reply.text}</p>
        {error ? <p role="alert" className="text-xs font-semibold text-red-600 mt-1">{error}</p> : null}
        <div className="flex gap-4 mt-2">
          <button className="text-xs font-bold text-[#12865F] hover:underline" onClick={() => setEditing(true)}>
            Edit
          </button>
          <button className="text-xs font-bold text-red-600 hover:underline" onClick={() => setConfirmDelete(true)}>
            Delete
          </button>
        </div>
        <ConfirmDialog
          open={confirmDelete}
          title="Delete your reply?"
          description="The reply will disappear from the review. You can write a new one anytime."
          confirmLabel="Delete reply"
          destructive
          isLoading={saving}
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      </div>
    );
  }

  return (
    <button onClick={() => setEditing(true)} className="mt-3 text-xs font-bold text-[#12865F] hover:underline" data-testid="reply-open">
      Reply to this review
    </button>
  );
}

export default function ReviewsPage() {
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [reviews, setReviews] = useState<KitchenReview[]>([]);
  const [sortBy, setSortBy] = useState<(typeof SORTS)[number]["key"]>("recent");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (sort: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const profile = await kitchenProfileApi.get();
      setKitchenId(profile.id);
      const [sum, list] = await Promise.all([
        kitchenReviewsApi.summary(profile.id),
        kitchenReviewsApi.list(profile.id, { page: 1, limit: PAGE_SIZE, sortBy: sort }),
      ]);
      setSummary(sum);
      setReviews(list?.items ?? []);
      setHasMore(Boolean(list?.meta?.hasNextPage));
      setPage(1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your reviews, please try again");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(sortBy);
  }, [load, sortBy]);

  const loadMore = async () => {
    if (!kitchenId) return;
    setIsLoadingMore(true);
    try {
      const list = await kitchenReviewsApi.list(kitchenId, { page: page + 1, limit: PAGE_SIZE, sortBy });
      setReviews((prev) => [...prev, ...(list?.items ?? [])]);
      setHasMore(Boolean(list?.meta?.hasNextPage));
      setPage((p) => p + 1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load more reviews");
    } finally {
      setIsLoadingMore(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner className="w-8 h-8 text-[#12865F]" />
      </div>
    );
  }

  if (error && reviews.length === 0 && !summary) {
    return (
      <Card>
        <EmptyState title="Something went wrong" description={error} action={<Button onClick={() => load(sortBy)}>Retry</Button>} />
      </Card>
    );
  }

  const total = summary?.total ?? 0;

  return (
    <div>
      <PageHeader title="Reviews" subtitle="What customers say about your kitchen" />

      {total === 0 ? (
        <Card>
          <EmptyState
            title="No reviews yet"
            description="Reviews appear here after customers rate their delivered orders. Your kitchen shows as New until then."
          />
        </Card>
      ) : (
        <>
          <Card className="mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              <div className="text-center sm:text-left sm:pr-6 sm:border-r border-slate-100">
                <p className="text-5xl font-extrabold text-slate-900">{(summary?.average ?? 0).toFixed(1)}</p>
                <div className="mt-1 flex justify-center sm:justify-start">
                  <Stars value={summary?.average ?? 0} />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {total} {total === 1 ? "review" : "reviews"}
                </p>
              </div>
              <div className="flex-1 flex flex-col gap-1.5">
                {[5, 4, 3, 2, 1].map((star) => {
                  const bucket = summary?.distribution?.find((d) => d.star === star);
                  return (
                    <div key={star} className="flex items-center gap-3 text-xs font-bold text-slate-500">
                      <span className="w-4">{star}</span>
                      <span className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                        <span className="block h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, bucket?.percent ?? 0)}%` }} />
                      </span>
                      <span className="w-8 text-right">{bucket?.count ?? 0}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>

          <div className="mb-4 max-w-xs">
            <TabBar
              tabs={SORTS.map((s) => ({ key: s.key, label: s.label }))}
              activeKey={sortBy}
              onChange={setSortBy}
            />
          </div>

          <div className="flex flex-col gap-3">
            {reviews.map((r) => (
              <Card key={r.id} className="!p-5">
                <div className="flex items-start gap-3">
                  <span className="w-10 h-10 rounded-full bg-[#12865F]/10 text-[#12865F] text-sm font-extrabold flex items-center justify-center shrink-0 overflow-hidden">
                    {r.author?.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.author.avatar} alt="" className="w-full h-full object-cover" />
                    ) : (
                      (r.author?.initials ?? "?").slice(0, 2)
                    )}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <p className="text-sm font-bold text-slate-800">{r.author?.name ?? "Customer"}</p>
                      <Stars value={r.rating} />
                      <span className="text-xs text-slate-400">{new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                    </div>
                    {r.meal?.name ? <p className="text-xs text-slate-400 mt-0.5">On {r.meal.name}</p> : null}
                    {r.comment ? <p className="text-sm text-slate-600 mt-2 whitespace-pre-wrap break-words">{r.comment}</p> : null}
                    {(r.tags ?? []).length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {r.tags.map((t) => (
                          <span key={t} className="rounded-full bg-slate-100 text-slate-500 text-[11px] font-bold px-2.5 py-1">
                            {t}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <ReplyBox
                      review={r}
                      onChanged={(reply) => setReviews((prev) => prev.map((x) => (x.id === r.id ? { ...x, reply } : x)))}
                    />
                  </div>
                </div>
              </Card>
            ))}
          </div>
          {error ? <p className="text-xs font-semibold text-red-600 mt-3">{error}</p> : null}
          {hasMore ? (
            <Button variant="outline" className="mt-5" onClick={loadMore} loading={isLoadingMore}>
              Show more
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
