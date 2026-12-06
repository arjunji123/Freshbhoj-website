// Staff accounts created by the RBAC specs live in the shared local DB and are capped at 50, so they must be removed again.
import { adminLogin, newApi } from "./api";

/** Deletes every staff account whose name starts with "E2E" through the owner API (`DELETE /admin/staff/:id?confirm=<name>`). */
export async function sweepE2eStaff(): Promise<number> {
  const admin = await adminLogin();
  const api = await newApi(admin.token);
  let n = 0;
  try {
    for (let pass = 0; pass < 5; pass++) {
      const r = await api.get("admin/staff?limit=100");
      if (!r.ok()) break;
      const data = (await r.json()).data;
      const items = ((Array.isArray(data) ? data : data?.items) ?? []) as { id: string; name: string }[];
      const mine = items.filter((s) => /^E2E/.test(s.name));
      if (!mine.length) break;
      for (const s of mine) if ((await api.delete(`admin/staff/${s.id}?confirm=${encodeURIComponent(s.name)}`)).ok()) n++;
    }
  } finally {
    await api.dispose();
  }
  return n;
}

/** Staff created by one spec file: remember them, delete exactly those in afterAll (a global sweep would race parallel workers). */
const mine: { id: string; name: string }[] = [];
export const trackStaff = (s: { id: string; name: string }) => void mine.push({ id: s.id, name: s.name });
export async function deleteTrackedStaff(): Promise<void> {
  if (!mine.length) return;
  const api = await newApi((await adminLogin()).token);
  try {
    for (const s of mine.splice(0)) await api.delete(`admin/staff/${s.id}?confirm=${encodeURIComponent(s.name)}`).catch(() => undefined);
  } finally {
    await api.dispose();
  }
}
