import { categoryArt } from "./categoryArt";

/** The category illustration as an <img> source (the website is light-only). */
export const categoryArtUri = (slug: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(categoryArt(slug))}`;
