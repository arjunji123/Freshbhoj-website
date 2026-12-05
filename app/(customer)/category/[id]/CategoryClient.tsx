"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { catalogApi, type MealSortBy } from "../../../../lib/browseApi";
import { EmptyState, ErrorState, MealGridSkeleton, MealTile, useAsync } from "../../_browse/ui";
import { LoadMore, toggleFav, usePagedMeals } from "../../_browse/paged";

const SORTS: { key: MealSortBy; label: string }[] = [
  { key: "recommended", label: "Recommended" },
  { key: "rating", label: "Top rated" },
  { key: "price_low", label: "Price: low to high" },
  { key: "prep_time_low", label: "Fastest" },
  { key: "newest", label: "Newest" },
];

/** One meal category (slug), like the app's CategoryMeals: header, sort chips, its dishes. */
export default function CategoryClient({ slug }: { slug: string }) {
  const [sortBy, setSortBy] = useState<MealSortBy>("recommended");
  const cats = useAsync(() => catalogApi.categories(), "cats");
  const name = cats.data?.find((c) => c.slug === slug)?.name ?? slug.replace(/-/g, " ");
  const params = useMemo(() => ({ category: slug, sortBy }), [slug, sortBy]);
  const meals = usePagedMeals(params);

  return (
    <div className="fb-rise">
      <Link href="/explore" className="inline-flex items-center gap-1 text-sm font-bold text-[#12865F] mb-3 hover:underline"><ChevronLeft size={16} />Explore</Link>
      <div className="rounded-[2rem] bg-[linear-gradient(150deg,#EEFBF4,#cdeedd)] px-6 py-8 lg:px-10 mb-6">
        <h1 className="text-3xl lg:text-4xl font-extrabold text-[#0C4A38] capitalize">{name}</h1>
        <p className="text-slate-600 mt-1">Fresh dishes from verified kitchens</p>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-3 mb-3 [scrollbar-width:none]" role="group" aria-label="Sort">
        {SORTS.map((s) => (
          <button key={s.key} type="button" aria-pressed={sortBy === s.key} onClick={() => setSortBy(s.key)} className={`h-10 px-4 shrink-0 rounded-full text-sm font-bold border transition-colors ${sortBy === s.key ? "bg-[#12865F] text-white border-[#12865F]" : "bg-white text-slate-700 border-slate-200 hover:border-[#12865F]"}`}>
            {s.label}
          </button>
        ))}
      </div>
      {meals.error && meals.items.length === 0 ? <ErrorState message={meals.error} onRetry={meals.retry} /> : meals.loading && meals.items.length === 0 ? <MealGridSkeleton /> : meals.items.length === 0 ? (
        <EmptyState title="Nothing here yet" hint="No kitchens are serving this category right now." action={<Link href="/explore" className="inline-flex h-10 items-center px-5 rounded-full bg-[#12865F] text-white text-sm font-extrabold">Back to Explore</Link>} />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">{meals.items.map((m) => <MealTile key={m.id} meal={m} onFavorite={(x) => toggleFav(x, meals.setFav)} />)}</div>
          {meals.hasNext ? <LoadMore loading={meals.loading} onClick={meals.loadMore} /> : null}
        </>
      )}
    </div>
  );
}
