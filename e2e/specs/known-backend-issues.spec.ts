// Documents confirmed BACKEND defects found by the suite. Races are probabilistic, so these tests only pin the allowed
// status set and surface the defect as an annotation in the report.
import { test, expect } from "../fixtures";
import { customerLogin, newApi } from "../helpers/api";

test.describe("known backend issues", () => {
  test("concurrent first reads of GET /customer/wallet: 409 'already exists' race (probabilistic)", async () => {
    let conflicts = 0;
    for (let round = 0; round < 3; round++) {
      const c = await customerLogin();
      const api = await newApi(c.tokens.accessToken);
      const rs = await Promise.all([1, 2, 3, 4, 5, 6].map(() => api.get("customer/wallet")));
      for (const r of rs) {
        expect([200, 409]).toContain(r.status()); // anything else is a new regression
        if (r.status() === 409) conflicts++;
      }
      await api.dispose();
    }
    if (conflicts) test.info().annotations.push({ type: "backend-bug", description: `wallet first-read race hit ${conflicts}x (should be 0): upsert the wallet row` });
    // When the backend is fixed, tighten this to: expect(conflicts).toBe(0)
  });
});
