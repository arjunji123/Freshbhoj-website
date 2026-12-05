// Where account pages send people for meals and kitchens (owned by the browse pages).
export const mealHref = (id: string) => `/meal/${id}`;
export const kitchenHref = (slug: string) => `/k/${slug}`;
export const reelHref = (id: string) => `/feed?reel=${id}`;
export const subscriptionHref = (id: string) => `/subscriptions/${id}`;
