// Where account pages send people for meals and kitchens (owned by the browse pages).
export const mealHref = (id: string) => `/meal/${id}`;
export const kitchenHref = (slug: string) => `/k/${slug}`;
export const reelHref = (id: string) => `/feed?reel=${id}`;
export const subscriptionHref = (id: string) => `/subscriptions/${id}`;

/** Only same-site paths from a broadcast are followed: anything else (external URL, `//host`) is ignored. */
export function safeDeepLink(link: string | undefined | null): string | null {
  return link && /^\/(?!\/)[A-Za-z0-9/_\-?=&.%]{0,200}$/.test(link) ? link : null;
}
