// Removes the throwaway data a run created in the shared local DB: fixture customers (soft delete + anonymise),
// fixture kitchens named "E2E ..." (hard delete when they have no orders). Opt out with E2E_KEEP_DATA=1.
// Orders placed on demo kitchens are cancelled by the per-test janitor; orders cannot be deleted (financial history).
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { adminLogin, newApi, PHONE_LOG_DIR } from "./helpers/api";
import { sweepE2eStaff } from "./helpers/staff";

export default async function globalTeardown() {
  if (process.env.E2E_KEEP_DATA) return;
  try {
    const admin = await adminLogin();
    const api = await newApi(admin.token);
    const log = path.join(PHONE_LOG_DIR, "phones.log");
    const phones = existsSync(log) ? Array.from(new Set(readFileSync(log, "utf8").split("\n").filter(Boolean))) : [];
    let users = 0;
    for (const phone of phones) {
      const r = await api.get(`admin/users?q=${encodeURIComponent(phone.replace("+91", ""))}&limit=5`);
      if (!r.ok()) continue;
      const items = ((await r.json()).data?.items ?? []) as { id: string; phone: string; status: string; role?: string }[];
      for (const u of items.filter((x) => x.phone === phone && x.status !== "DELETED" && x.role !== "ADMIN")) {
        const d = await api.delete(`admin/users/${u.id}?confirm=${encodeURIComponent(u.phone)}`);
        if (d.ok()) users++;
      }
    }
    let kitchens = 0;
    for (let page = 1; page <= 20; page++) {
      const r = await api.get(`admin/kitchens?q=E2E&limit=100&page=${page}`);
      if (!r.ok()) break;
      const body = (await r.json()).data;
      const items = (body?.items ?? []) as { id: string; slug: string; name: string }[];
      for (const k of items.filter((x) => /^E2E /.test(x.name))) {
        const d = await api.delete(`admin/kitchens/${k.id}?confirm=${encodeURIComponent(k.slug)}&deleteAccount=true`);
        if (d.ok()) kitchens++;
      }
      if (!body?.meta?.hasNextPage) break;
    }
    await api.dispose();
    const staff = await sweepE2eStaff().catch(() => 0);
    console.log(`\n[e2e cleanup] removed ${users} fixture users, ${kitchens} fixture kitchens and ${staff} fixture staff`);
  } catch (e) {
    console.warn("[e2e cleanup] skipped:", (e as Error).message);
  }
}
