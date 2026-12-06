export const BASE: string;
export const API: string;
export const PROFILES: Record<string, { viewport: { width: number; height: number }; cpu: number; net: unknown; mobile: boolean }>;
export interface PerfRun {
  lcp: number; lcpRaw: number; lcpEl: string; cls: number; fcp: number; tbt: number; inp: number; ttfb: number; loadMs: number;
  images: number; brokenImages: string[]; pendingImages: number; blank: number; imagesWithoutDims: number;
  jsKB: number; cssKB: number; imgKB: number; mediaKB: number; fontKB: number; totalKB: number; requests: number; jsRequests: number;
  slowestApi: { path: string; ms: number; status: number }[]; apiCount: number; uncompressed: string[]; errors: string[];
}
export function discover(): Promise<{ mealId?: string; kitchenSlug?: string; categoryId?: string }>;
export function pageList(o?: { admin?: boolean }): Promise<[string, string][]>;
import type { Browser } from "@playwright/test";
export function measureOnce(browser: Browser, url: string, profile: string, o?: { token?: string }): Promise<PerfRun>;
export function launchBrowser(extra?: string[]): Promise<Browser>;
export function stubCdn(context: import("@playwright/test").BrowserContext): Promise<void>;
export const useStub: () => boolean;
