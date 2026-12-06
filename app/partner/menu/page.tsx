"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckSquare, Flame, Pencil, Plus, Trash2 } from "lucide-react";
import { ApiError, kitchenMenuApi } from "../../../lib/kitchenApi";
import type { MealDetail } from "../../../lib/types";
import BulkMenuBar, { BULK_MAX } from "../components/BulkMenuBar";
import { Badge, Button, Card, ConfirmDialog, EmptyState, FoodTypeDot, PageHeader, Spinner, TabBar } from "../components/ui";
import OptimizedImage from "../../Components/OptimizedImage";

const ALL_CATEGORY = "all";

export default function MenuPage() {
  const [meals, setMeals] = useState<MealDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MealDetail | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>(ALL_CATEGORY);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    setIsLoading(true);
    try {
      setMeals(await kitchenMenuApi.list());
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your menu, please try again");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleToggle = async (meal: MealDetail) => {
    setError(null);
    setBusyId(meal.id);
    try {
      await kitchenMenuApi.setAvailability(meal.id, !meal.isAvailable);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update, please try again");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (meal: MealDetail) => {
    setPendingDelete(null);
    setError(null);
    setBusyId(meal.id);
    try {
      await kitchenMenuApi.remove(meal.id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not remove, please try again");
    } finally {
      setBusyId(null);
    }
  };

  const toggleSelected = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const exitSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };

  const categories = useMemo(() => {
    const seen = new Map<string, { id: string; slug: string; name: string }>();
    for (const meal of meals) {
      if (meal.category && !seen.has(meal.category.id)) seen.set(meal.category.id, meal.category);
    }
    return Array.from(seen.values());
  }, [meals]);

  const visibleMeals =
    activeCategory === ALL_CATEGORY ? meals : meals.filter((meal) => meal.category?.id === activeCategory);

  return (
    <div>
      <PageHeader
        title="Menu"
        subtitle={`${meals.length} dish${meals.length === 1 ? "" : "es"}`}
        action={
          <div className="flex items-center gap-2">
            {meals.length > 1 ? (
              <Button variant="outline" onClick={() => (selecting ? exitSelecting() : setSelecting(true))} aria-pressed={selecting}>
                <CheckSquare size={16} /> {selecting ? "Done" : "Select"}
              </Button>
            ) : null}
            <Link href="/partner/menu/new">
              <Button>
                <Plus size={16} /> Add dish
              </Button>
            </Link>
          </div>
        }
      />
      {notice ? <p role="status" className="text-xs font-semibold text-[#12865F] mb-4">{notice}</p> : null}
      {error && meals.length > 0 ? <p className="text-xs font-semibold text-red-600 mb-4">{error}</p> : null}

      {meals.length > 0 && categories.length > 0 ? (
        <TabBar
          className="mb-6"
          tabs={[{ key: ALL_CATEGORY, label: "All" }, ...categories.map((c) => ({ key: c.id, label: c.name }))]}
          activeKey={activeCategory}
          onChange={setActiveCategory}
        />
      ) : null}

      {isLoading ? (
        <div className="flex items-center justify-center py-24">
          <Spinner className="w-8 h-8 text-[#12865F]" />
        </div>
      ) : meals.length === 0 ? (
        <Card>
          {error ? (
            <EmptyState title="Couldn't load your menu" description={error} action={<Button onClick={load}>Retry</Button>} />
          ) : (
            <EmptyState
              title="No dishes yet"
              description="Add your first dish — describe it and let AI suggest nutrition facts and a health score."
              action={
                <Link href="/partner/menu/new">
                  <Button>Add your first dish</Button>
                </Link>
              }
            />
          )}
        </Card>
      ) : visibleMeals.length === 0 ? (
        <Card>
          <EmptyState title="No dishes in this category" description="Try a different category, or add a new dish here." />
        </Card>
      ) : (
        <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 ${selecting ? "pb-32" : ""}`}>
          {selecting ? (
            <div className="col-span-full flex items-center gap-3 text-xs font-bold text-slate-500">
              <button
                className="text-[#12865F] hover:underline"
                onClick={() => setSelected(new Set(visibleMeals.slice(0, BULK_MAX).map((m) => m.id)))}
              >
                Select all{visibleMeals.length > BULK_MAX ? ` (first ${BULK_MAX})` : ` ${visibleMeals.length}`}
              </button>
              <button className="hover:underline" onClick={() => setSelected(new Set())}>
                Clear
              </button>
            </div>
          ) : null}
          {visibleMeals.map((meal) => (
            <Card
              key={meal.id}
              className={`!p-4 relative ${selecting && selected.has(meal.id) ? "ring-2 ring-[#12865F]" : ""}`}
              onClick={selecting ? () => toggleSelected(meal.id) : undefined}
            >
              {selecting ? (
                <input
                  type="checkbox"
                  checked={selected.has(meal.id)}
                  onChange={() => toggleSelected(meal.id)}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Select ${meal.name}`}
                  className="absolute top-3 left-3 z-10 w-5 h-5 accent-[#12865F]"
                />
              ) : null}
              <div className="w-full h-36 rounded-xl overflow-hidden bg-slate-100 mb-3">
                {meal.image ? (
                  <OptimizedImage src={meal.image} alt={meal.name} onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} className="w-full h-full object-cover" />
                ) : null}
              </div>
              <div className="flex items-start justify-between gap-2 mb-1">
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900 min-w-0">
                  <FoodTypeDot foodType={meal.foodType} />
                  <span className="line-clamp-1">{meal.name}</span>
                </h3>
                <Badge tone={meal.isAvailable ? "success" : "neutral"}>{meal.isAvailable ? "Live" : "Draft"}</Badge>
              </div>
              {meal.category ? <p className="text-[11px] font-semibold text-slate-400 mb-1">{meal.category.name}</p> : null}
              <p className="text-sm font-bold text-slate-700 mb-2">₹{meal.price}</p>
              <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-4">
                <Flame size={12} />
                {meal.nutrition.calories ?? 0} kcal · {meal.nutrition.proteinG ?? 0}g protein
              </div>
              {selecting ? null : (
              <div className="flex items-center gap-2">
                <Link href={`/partner/menu/${meal.id}`} className="flex-1">
                  <Button variant="outline" className="w-full !py-2 !text-xs">
                    <Pencil size={13} /> Edit
                  </Button>
                </Link>
                <button
                  onClick={() => handleToggle(meal)}
                  disabled={busyId === meal.id}
                  className="text-xs font-bold text-slate-500 hover:text-[#12865F] px-3 py-2.5 rounded-lg disabled:opacity-50"
                >
                  {meal.isAvailable ? "Pause" : "Publish"}
                </button>
                <button
                  onClick={() => setPendingDelete(meal)}
                  disabled={busyId === meal.id}
                  aria-label={`Delete ${meal.name}`}
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {selecting ? (
        <BulkMenuBar
          ids={Array.from(selected)}
          onError={setError}
          onDone={async (message) => {
            setError(null);
            setNotice(message);
            exitSelecting();
            await load();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove this dish?"
        description={pendingDelete ? `"${pendingDelete.name}" will be removed permanently.` : undefined}
        confirmLabel="Remove"
        destructive
        onConfirm={() => pendingDelete && handleDelete(pendingDelete)}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
