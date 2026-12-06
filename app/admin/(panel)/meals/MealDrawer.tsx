"use client";

import Link from "next/link";
import { useState } from "react";
import { MoreHorizontal, Save, Star } from "lucide-react";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { catalogApi, type FoodType, type MealDetail, type MealSlot, type UpdateMealBody } from "../../../../lib/admin/api/catalog";
import { humanize } from "../../../../lib/admin/text";
import { Button, DateTime, Drawer, EmptyState, ErrorState, FormField, Input, KeyValueGrid, MenuList, Money, Popover, Select, StatusBadge, Tabs, Textarea, cn, type TabItem } from "../../_ui";
import { Callout, DrawerSkeleton, MiniStat, MiniStatGrid, Section } from "../../_ui/detail";
import { FoodMark, Rating, Thumb, initials } from "../../_ui/media";
import { KitchenLink, UserLink } from "../../_ui/links";
import type { MealLite, useMealActions } from "./mealActions";

type Actions = ReturnType<typeof useMealActions>;

const TABS: TabItem[] = [
  { id: "overview", label: "Overview" },
  { id: "custom", label: "Customisation" },
  { id: "stats", label: "Stats & reviews" },
  { id: "edit", label: "Edit" },
];

const FOOD: Array<{ value: FoodType; label: string }> = [
  { value: "VEG", label: "Veg" },
  { value: "EGG", label: "Egg" },
  { value: "NON_VEG", label: "Non-veg" },
  { value: "VEGAN", label: "Vegan" },
];
const SLOTS: MealSlot[] = ["BREAKFAST", "LUNCH", "DINNER", "SNACKS"];

const lite = (d: MealDetail): MealLite => ({ id: d.id, name: d.name, slug: d.slug, isAvailable: d.isAvailable, isBestseller: d.isBestseller });

export function MealDrawer({ id, onClose, actions }: { id: string | null; onClose: () => void; actions: Actions }) {
  const [tab, setTab] = useState("overview");
  const q = useAdminQuery<MealDetail>(id ? `meals/detail/${id}` : null, (signal) => catalogApi.meal(id!, signal), { staleTime: 5_000 });
  const d = q.data && q.data.id === id ? q.data : undefined;
  const tabs = TABS.map((t) => (t.id === "custom" && d ? { ...t, count: d.customizationGroups.length } : t));
  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      width="xl"
      title={d?.name ?? "Meal"}
      description={d ? `${d.kitchen.name}${d.category ? ` · ${d.category.name}` : ""}` : undefined}
      headerExtra={
        d && (
          <Popover
            label="Meal actions"
            width={230}
            trigger={({ toggle, ref, props }) => (
              <Button ref={ref} size="sm" variant="secondary" onClick={toggle} rightIcon={<MoreHorizontal className="h-4 w-4" />} {...props}>
                Actions
              </Button>
            )}
          >
            {(close) => <MenuList close={close} items={actions.menu(lite(d))} />}
          </Popover>
        )
      }
    >
      {q.error && !d ? (
        <ErrorState message={q.error.message} onRetry={q.refetch} />
      ) : !d ? (
        <DrawerSkeleton />
      ) : (
        <div className="space-y-4">
          <Hero d={d} />
          <Tabs items={tabs} value={tab} onChange={setTab} ariaLabel="Meal sections" />
          <div key={tab} className="adm-fade pb-2">
            {tab === "overview" && <OverviewTab d={d} />}
            {tab === "custom" && <CustomTab d={d} />}
            {tab === "stats" && <StatsTab d={d} />}
            {tab === "edit" && <EditForm key={d.updatedAt} d={d} />}
          </div>
        </div>
      )}
    </Drawer>
  );
}

function Hero({ d }: { d: MealDetail }) {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3.5">
        <Thumb src={d.images[0]} size={76} fallback={initials(d.name)} className="!rounded-2xl" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[16px] font-bold">
            <FoodMark type={d.foodType} />
            <span className="truncate">{d.name}</span>
            {d.isBestseller && <Star className="h-4 w-4 shrink-0 fill-[#F2A900] text-[#F2A900]" aria-label="Bestseller" />}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <Money value={d.price} className="text-[18px] font-bold" />
            {d.mrp && d.mrp > d.price && <Money value={d.mrp} className="text-[13px] text-[#8A9791] line-through" />}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <StatusBadge status={d.isAvailable ? "ACTIVE" : "INACTIVE"} label={d.isAvailable ? "Available" : "Hidden"} />
            <Rating value={d.rating} count={d.ratingCount} />
          </div>
        </div>
      </div>
      {!d.visibleToCustomers && (
        <Callout tone="warn" title="Not visible to customers right now">
          {!d.isAvailable ? "The dish is switched off. " : ""}
          {d.kitchen.status !== "ACTIVE" ? `The kitchen is ${humanize(d.kitchen.status).toLowerCase()}, so none of its dishes are shown.` : ""}
        </Callout>
      )}
    </div>
  );
}

function OverviewTab({ d }: { d: MealDetail }) {
  const tags = (arr: string[]) => (arr.length ? <div className="flex flex-wrap gap-1.5">{arr.map((s) => <span key={s} className="rounded-full bg-[#EEF2F0] px-2 py-0.5 text-[12px] font-medium text-[#3D4D47]">{humanize(s)}</span>)}</div> : null);
  return (
    <div className="space-y-4">
      {d.images.length > 1 && (
        <div className="adm-scroll -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {d.images.map((u) => (
            <a key={u} href={u} target="_blank" rel="noreferrer" className="shrink-0">
              <Thumb src={u} size={88} fallback={initials(d.name)} className="!rounded-xl" />
            </a>
          ))}
        </div>
      )}
      <Section title="Dish">
        <KeyValueGrid
          items={[
            { label: "Kitchen", value: <KitchenLink id={d.kitchen.id}>{d.kitchen.name}</KitchenLink> },
            { label: "City", value: d.kitchen.city },
            { label: "Category", value: d.category?.name },
            { label: "Cuisine", value: d.cuisine?.name },
            { label: "Food type", value: <span className="inline-flex items-center gap-1.5"><FoodMark type={d.foodType} />{humanize(d.foodType)}</span> },
            { label: "Jain option", value: d.isJainAvailable ? "Available" : "No" },
            { label: "Slots", value: tags(d.slots) },
            { label: "Prep time", value: d.prepTimeMins ? `${d.prepTimeMins} min` : null },
            { label: "Description", value: d.description, wide: true },
            { label: "Goal tags", value: tags(d.goalTags), wide: true },
            { label: "Ingredients", value: d.ingredients.length ? d.ingredients.join(", ") : null, wide: true },
            { label: "Allergens", value: d.allergens.length ? d.allergens.join(", ") : null, wide: true },
            { label: "Created", value: <DateTime value={d.createdAt} /> },
            { label: "Updated", value: <DateTime value={d.updatedAt} relative /> },
          ]}
        />
      </Section>
    </div>
  );
}

function CustomTab({ d }: { d: MealDetail }) {
  if (!d.customizationGroups.length) return <EmptyState title="No customisation options" description="Customers order this dish as is: no add-ons or variants." className="!py-10" />;
  return (
    <div className="space-y-3">
      {d.customizationGroups.map((g) => (
        <Section key={g.id} title={g.name} actions={<StatusBadge status={g.isRequired ? "PENDING" : "INACTIVE"} label={g.isRequired ? "Required" : "Optional"} tone={g.isRequired ? "amber" : "gray"} />}>
          <div className="mb-2 text-[12.5px] text-[#6B7A74]">Choose {g.minSelect === g.maxSelect ? g.maxSelect : `${g.minSelect} to ${g.maxSelect}`}</div>
          <ul className="-my-1.5 divide-y divide-[#EEF2F0]">
            {g.options.map((o) => (
              <li key={o.id} className="flex items-center gap-2 py-2 text-[13.5px]">
                <span className={cn("min-w-0 flex-1 truncate", !o.isAvailable && "text-[#8A9791] line-through")}>{o.name}</span>
                {o.isDefault && <span className="rounded-full bg-[#E6F6EF] px-2 py-0.5 text-[11.5px] font-semibold text-[#0C6446]">Default</span>}
                {!o.isAvailable && <span className="text-[12px] text-[#8A9791]">Unavailable</span>}
                <span className="shrink-0 tabular-nums text-[#3D4D47]">{o.priceDelta ? `${o.priceDelta > 0 ? "+" : "−"}₹${Math.abs(o.priceDelta)}` : "Free"}</span>
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </div>
  );
}

function StatsTab({ d }: { d: MealDetail }) {
  const s = d.stats;
  return (
    <div className="space-y-4">
      <MiniStatGrid>
        <MiniStat label="Delivered units" value={s.deliveredUnits} />
        <MiniStat label="Delivered revenue" value={<Money value={s.deliveredRevenue} />} />
        <MiniStat label="Order lines" value={s.orderLines} />
        <MiniStat label="Favourites" value={s.favourites} />
        <MiniStat label="In carts now" value={s.inCarts} />
        <MiniStat label="Reels / stories" value={`${s.reels} / ${s.stories}`} />
      </MiniStatGrid>
      <Section title={`Reviews (${s.reviews})`} actions={<Link href={`/admin/reviews?mealId=${d.id}`} className="text-[13px] font-semibold text-[#12865F] hover:underline">All reviews</Link>}>
        {d.recentReviews.length === 0 ? (
          <p className="text-[13.5px] text-[#6B7A74]">No reviews for this dish yet.</p>
        ) : (
          <ul className="space-y-3">
            {d.recentReviews.map((r) => (
              <li key={r.id} className="text-[13.5px]">
                <div className="flex flex-wrap items-center gap-2">
                  <Rating stars value={r.rating} />
                  <span className="font-semibold">{r.user ? <UserLink id={r.user.id}>{r.user.fullName || "Customer"}</UserLink> : "Customer"}</span>
                  <DateTime value={r.createdAt} relative className="text-[12px] text-[#8A9791]" />
                </div>
                {r.comment && <p className="mt-1 text-[#3D4D47]">{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function EditForm({ d }: { d: MealDetail }) {
  const init = { name: d.name, description: d.description ?? "", price: String(d.price), mrp: d.mrp ? String(d.mrp) : "", foodType: d.foodType, jain: d.isJainAvailable, slots: d.slots, prep: d.prepTimeMins ? String(d.prepTimeMins) : "", categoryId: d.categoryId ?? d.category?.id ?? "", cuisineId: d.cuisineId ?? d.cuisine?.id ?? "" };
  const [f, setF] = useState(init);
  const [err, setErr] = useState<string | null>(null);
  const cats = useAdminQuery("meals/categories", (s) => catalogApi.categories(s), { staleTime: 300_000 });
  const cuis = useAdminQuery("meals/cuisines", (s) => catalogApi.cuisines(s), { staleTime: 300_000 });
  const save = useAdminMutation((b: UpdateMealBody) => catalogApi.update(d.id, b), {
    successMessage: "Dish saved",
    invalidate: ["meals", "kitchens"],
    errorMessage: false,
    onError: (e) => setErr(e.message),
    onSuccess: () => setErr(null),
  });

  const price = Number(f.price);
  const mrp = f.mrp === "" ? null : Number(f.mrp);
  const e: Record<string, string | undefined> = {
    name: f.name.trim().length < 2 ? "At least 2 characters." : undefined,
    price: !Number.isInteger(price) || price < 1 || price > 100000 ? "Whole rupees between 1 and 1,00,000." : undefined,
    mrp: mrp !== null && (!Number.isInteger(mrp) || mrp < 1 || mrp > 100000) ? "Whole rupees between 1 and 1,00,000." : mrp !== null && Number.isFinite(price) && mrp < price ? `MRP must be at least the price (₹${price}).` : undefined,
    jain: f.jain && !["VEG", "VEGAN"].includes(f.foodType) ? "Jain option is only for veg or vegan dishes." : undefined,
    slots: f.slots.length === 0 ? "Pick at least one slot." : undefined,
    prep: f.prep && (!Number.isInteger(Number(f.prep)) || Number(f.prep) < 1 || Number(f.prep) > 240) ? "1 to 240 minutes." : undefined,
  };
  const invalid = Object.values(e).some(Boolean);

  const body: UpdateMealBody = {};
  if (f.name.trim() !== init.name) body.name = f.name.trim();
  if (f.description !== init.description) body.description = f.description;
  if (f.price !== init.price) body.price = price;
  if (f.mrp !== init.mrp) body.mrp = mrp;
  if (f.foodType !== init.foodType) body.foodType = f.foodType;
  if (f.jain !== init.jain) body.isJainAvailable = f.jain;
  if ([...f.slots].sort().join() !== [...init.slots].sort().join()) body.slots = f.slots;
  if (f.prep !== init.prep && f.prep) body.prepTimeMins = Number(f.prep);
  if (f.categoryId !== init.categoryId) body.categoryId = f.categoryId || null;
  if (f.cuisineId !== init.cuisineId) body.cuisineId = f.cuisineId || null;
  const dirty = Object.keys(body).length > 0;

  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!dirty || invalid) return;
        setErr(null);
        save.mutate(body);
      }}
    >
      <Section
        title="Edit dish"
        actions={
          <Button type="submit" size="sm" variant="primary" leftIcon={<Save className="h-4 w-4" />} loading={save.loading} disabled={!dirty || invalid}>
            Save changes
          </Button>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Name" error={e.name} className="sm:col-span-2">{({ id, invalid: bad }) => <Input id={id} value={f.name} onChange={(x) => setF({ ...f, name: x.target.value })} invalid={bad} maxLength={100} />}</FormField>
          <FormField label="Description" className="sm:col-span-2">{({ id }) => <Textarea id={id} value={f.description} onChange={(x) => setF({ ...f, description: x.target.value })} maxLength={1500} rows={4} />}</FormField>
          <FormField label="Price (₹)" error={e.price}>{({ id, invalid: bad }) => <Input id={id} inputMode="numeric" value={f.price} onChange={(x) => setF({ ...f, price: x.target.value.replace(/\D/g, "") })} invalid={bad} />}</FormField>
          <FormField label="MRP (₹)" error={e.mrp} hint="Strike-through price. Leave empty for none.">{({ id, invalid: bad }) => <Input id={id} inputMode="numeric" value={f.mrp} onChange={(x) => setF({ ...f, mrp: x.target.value.replace(/\D/g, "") })} invalid={bad} />}</FormField>
          <FormField label="Food type">
            {({ id }) => <Select id={id} value={f.foodType} onChange={(x) => setF({ ...f, foodType: x.target.value as FoodType })} options={FOOD} />}
          </FormField>
          <FormField label="Prep time (minutes)" error={e.prep}>{({ id, invalid: bad }) => <Input id={id} inputMode="numeric" value={f.prep} onChange={(x) => setF({ ...f, prep: x.target.value.replace(/\D/g, "") })} invalid={bad} />}</FormField>
          <FormField label="Category">
            {({ id }) => (
              <Select id={id} value={f.categoryId} onChange={(x) => setF({ ...f, categoryId: x.target.value })}>
                <option value="">No category</option>
                {cats.data?.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            )}
          </FormField>
          <FormField label="Cuisine">
            {({ id }) => (
              <Select id={id} value={f.cuisineId} onChange={(x) => setF({ ...f, cuisineId: x.target.value })}>
                <option value="">No cuisine</option>
                {cuis.data?.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            )}
          </FormField>
          <FormField label="Meal slots" error={e.slots} className="sm:col-span-2">
            {() => (
              <div className="flex flex-wrap gap-1.5">
                {SLOTS.map((s) => {
                  const on = f.slots.includes(s);
                  return (
                    <button key={s} type="button" aria-pressed={on} onClick={() => setF({ ...f, slots: on ? f.slots.filter((x) => x !== s) : [...f.slots, s] })} className={cn("rounded-full border px-3 py-1.5 text-[13px] font-semibold transition", on ? "border-[#12865F] bg-[#E6F6EF] text-[#0C6446]" : "border-[#DDE5E1] bg-white text-[#3D4D47] hover:bg-[#F6F8F7]")}>
                      {humanize(s)}
                    </button>
                  );
                })}
              </div>
            )}
          </FormField>
          <FormField label="Jain option" error={e.jain} className="sm:col-span-2">
            {({ id }) => (
              <label htmlFor={id} className="inline-flex cursor-pointer items-center gap-2 text-[13.5px]">
                <input id={id} type="checkbox" checked={f.jain} onChange={(x) => setF({ ...f, jain: x.target.checked })} className="h-4 w-4 accent-[#12865F]" />
                A Jain version is available
              </label>
            )}
          </FormField>
        </div>
        {err && (
          <div className="mt-4">
            <Callout tone="danger">{err}</Callout>
          </div>
        )}
      </Section>
    </form>
  );
}
