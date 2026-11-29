/**
 * Bhoju, the FreshBhoj food buddy. The 3D character is a separate hosted app that we embed.
 * Set NEXT_PUBLIC_BHOJU_URL to its public deployment URL. While it is unset, Bhoju stays hidden.
 */
const BASE_URL = process.env.NEXT_PUBLIC_BHOJU_URL;

function buildSrc(base: string) {
  const url = new URL(base);
  url.searchParams.set("widget", "1");
  url.searchParams.set("name", "Bhoju");
  url.searchParams.set("preset", "freshbhoj-mint");
  return url.toString();
}

export const BHOJU_SRC = BASE_URL ? buildSrc(BASE_URL) : null;

/** Window event that opens the Bhoju panel from anywhere on the page. */
export const BHOJU_OPEN_EVENT = "bhoju:open";
