/** "KITCHEN_DETAILS" -> "Kitchen details". */
export const humanize = (s: string | null | undefined) => (s ? s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : "");

export const KITCHEN_TYPE_LABEL: Record<string, string> = {
  HOME_KITCHEN: "Home kitchen",
  CLOUD_KITCHEN: "Cloud kitchen",
  RESTAURANT: "Restaurant",
  TIFFIN_SERVICE: "Tiffin service",
};

export const DOC_TYPE_LABEL: Record<string, string> = {
  FSSAI: "FSSAI licence",
  GST: "GST certificate",
  PAN: "PAN card",
  AADHAAR: "Aadhaar",
  SHOP_LICENSE: "Shop licence",
  BANK_PROOF: "Bank proof",
  KITCHEN_PHOTO_FRONT: "Kitchen photo (front)",
  KITCHEN_PHOTO_MAIN: "Kitchen photo (inside)",
};

export const DAY_LABEL: Record<string, string> = { MONDAY: "Monday", TUESDAY: "Tuesday", WEDNESDAY: "Wednesday", THURSDAY: "Thursday", FRIDAY: "Friday", SATURDAY: "Saturday", SUNDAY: "Sunday" };

/** "14:30" -> "2:30 PM". */
export function time12(hhmm: string | null | undefined) {
  if (!hhmm) return "—";
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h)) return hhmm;
  return `${h % 12 || 12}:${String(m ?? 0).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

/** Phone like +919876543210 -> +91 98765 43210. */
export function prettyPhone(p: string | null | undefined) {
  if (!p) return "—";
  const m = p.match(/^\+91(\d{5})(\d{5})$/);
  return m ? `+91 ${m[1]} ${m[2]}` : p;
}
