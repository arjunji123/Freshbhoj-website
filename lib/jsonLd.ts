// schema.org JSON-LD for the public kitchen and dish pages. Built only from fields the PUBLIC API already returns
// (so the demo-data flag is respected server-side) and never includes phone numbers or other contact details.
const SITE = "https://freshbhoj.com";

type Json = Record<string, unknown>;

/** JSON for a <script type="application/ld+json">: `<` is escaped so page text can never close the tag. */
export function jsonLdString(data: Json): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(new RegExp(String.fromCharCode(0x2028), "g"), "\\u2028")
    .replace(new RegExp(String.fromCharCode(0x2029), "g"), "\\u2029");
}

function rating(value: unknown, count: unknown): Json | undefined {
  const v = Number(value);
  const c = Number(count);
  if (!Number.isFinite(v) || !Number.isFinite(c) || c < 1 || v <= 0) return undefined;
  return { "@type": "AggregateRating", ratingValue: Math.round(v * 10) / 10, reviewCount: Math.round(c), bestRating: 5, worstRating: 1 };
}

export interface KitchenLd {
  slug?: string;
  name?: string;
  tagline?: string | null;
  description?: string | null;
  coverImage?: string | null;
  logoUrl?: string | null;
  rating?: number;
  ratingCount?: number;
  specialities?: string[];
  address?: { line?: string; locality?: string; city?: string; state?: string; pincode?: string; latitude?: number | null; longitude?: number | null };
  openingHours?: { opensAt?: string; closesAt?: string };
}

export function kitchenJsonLd(k: KitchenLd): Json | null {
  if (!k.name || !k.slug) return null;
  const a = k.address;
  const out: Json = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    "@id": `${SITE}/k/${encodeURIComponent(k.slug)}#kitchen`,
    name: k.name,
    url: `${SITE}/k/${encodeURIComponent(k.slug)}`,
    description: (k.description || k.tagline || undefined)?.slice(0, 300),
    image: [k.coverImage, k.logoUrl].filter(Boolean),
    servesCuisine: k.specialities?.length ? k.specialities : undefined,
    aggregateRating: rating(k.rating, k.ratingCount),
  };
  if (a?.city || a?.line) {
    out.address = {
      "@type": "PostalAddress",
      streetAddress: a.line,
      addressLocality: a.locality || a.city,
      addressRegion: a.state,
      postalCode: a.pincode,
      addressCountry: "IN",
    };
  }
  if (typeof a?.latitude === "number" && typeof a?.longitude === "number") {
    out.geo = { "@type": "GeoCoordinates", latitude: a.latitude, longitude: a.longitude };
  }
  if (k.openingHours?.opensAt && k.openingHours?.closesAt) {
    out.openingHoursSpecification = {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      opens: k.openingHours.opensAt,
      closes: k.openingHours.closesAt,
    };
  }
  return JSON.parse(JSON.stringify(out)); // drop undefined
}

export interface MealLd {
  id?: string;
  name?: string;
  description?: string | null;
  image?: string | null;
  images?: string[];
  price?: number;
  rating?: number;
  ratingCount?: number;
  isAvailable?: boolean;
  isOrderable?: boolean;
  category?: { name?: string };
  kitchen?: { name?: string; slug?: string };
}

export function mealJsonLd(m: MealLd): Json | null {
  if (!m.name || !m.id || typeof m.price !== "number") return null;
  const url = `${SITE}/meal/${m.id}`;
  const out: Json = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#dish`,
    name: m.name,
    url,
    description: m.description?.slice(0, 300),
    image: m.images?.length ? m.images : m.image ? [m.image] : undefined,
    category: m.category?.name,
    brand: m.kitchen?.name ? { "@type": "Brand", name: m.kitchen.name } : undefined,
    aggregateRating: rating(m.rating, m.ratingCount),
    offers: {
      "@type": "Offer",
      url,
      price: m.price,
      priceCurrency: "INR",
      availability: m.isAvailable !== false && m.isOrderable !== false ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: m.kitchen?.name ? { "@type": "Organization", name: m.kitchen.name } : undefined,
    },
  };
  return JSON.parse(JSON.stringify(out));
}
