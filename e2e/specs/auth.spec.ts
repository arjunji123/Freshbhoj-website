import { test, expect, settle } from "../fixtures";
import { customerLogin, kitchenLogin, uniquePhone, newApi, OTP } from "../helpers/api";
import { enterPhone, typeOtp } from "../helpers/ui";

test.describe("sign in: account detection", () => {
  test("rejects invalid numbers client-side (button disabled)", async ({ page }) => {
    await page.goto("/signin");
    const cont = page.getByRole("button", { name: /continue/i });
    await expect(cont).toBeDisabled();
    await page.getByLabel("Phone number").fill("12345");
    await expect(cont).toBeDisabled();
    await page.getByLabel("Phone number").fill("1234567890"); // starts with 1: invalid Indian mobile
    await expect(cont).toBeDisabled();
    await page.getByLabel("Phone number").fill("98765abc43210");
    await expect(page.getByLabel("Phone number")).toHaveValue("9876543210"); // non-digits stripped, capped at 10
    await expect(cont).toBeEnabled();
  });

  test("unknown number -> 'No account yet' with sign-up link @smoke", async ({ page }) => {
    await page.goto("/signin");
    await enterPhone(page, uniquePhone());
    await page.getByRole("button", { name: /continue/i }).click();
    await expect(page.getByRole("heading", { name: /no account yet/i })).toBeVisible();
    await page.getByRole("link", { name: /sign up/i }).click();
    await expect(page).toHaveURL(/\/signup\?phone=\d{10}/);
    await page.getByRole("button", { name: /as a user/i }).click();
    await expect(page.getByLabel("Phone number")).not.toHaveValue(""); // prefilled from ?phone=
  });

  test("existing customer -> OTP step -> signed in -> explore @smoke", async ({ page }) => {
    const c = await customerLogin();
    await page.goto("/signin");
    await enterPhone(page, c.phone);
    await page.getByRole("button", { name: /continue/i }).click();
    await expect(page.getByRole("heading", { name: /enter your code/i })).toBeVisible();
    await expect(page.getByText(/dev mode otp/i)).toBeVisible();
    await typeOtp(page);
    await page.waitForURL(/\/explore/);
    expect(await page.evaluate(() => localStorage.getItem("fb_customer_tokens"))).toContain("accessToken");
  });

  test("honours ?next= after sign in", async ({ page }) => {
    const c = await customerLogin();
    await page.goto("/signin?next=/wallet");
    await enterPhone(page, c.phone);
    await page.getByRole("button", { name: /continue/i }).click();
    await typeOtp(page);
    await page.waitForURL(/\/wallet/);
  });

  test("open-redirect attempt via ?next=//evil.com is ignored", async ({ page }) => {
    const c = await customerLogin();
    await page.goto("/signin?next=//evil.example.com");
    await enterPhone(page, c.phone);
    await page.getByRole("button", { name: /continue/i }).click();
    await typeOtp(page);
    await page.waitForURL(/\/explore/);
    expect(new URL(page.url()).hostname).toBe("localhost");
  });

  test("kitchen-only number -> partner flow (onboarding for a fresh account)", async ({ page }) => {
    const phone = uniquePhone();
    await kitchenLogin(phone); // creates the kitchen account via API
    await page.goto("/signin");
    await enterPhone(page, phone);
    await page.getByRole("button", { name: /continue/i }).click();
    await expect(page.getByRole("heading", { name: /enter your code/i })).toBeVisible();
    await typeOtp(page);
    await page.waitForURL(/\/partner\//);
    expect(page.url()).toMatch(/\/partner\/(onboarding|dashboard)/);
  });

  test("demo partner (ACTIVE) lands on dashboard", async ({ page }) => {
    await page.goto("/signin");
    await enterPhone(page, "+919999900101");
    await page.getByRole("button", { name: /continue/i }).click();
    await typeOtp(page);
    await page.waitForURL(/\/partner\/dashboard/);
  });

  test("number that is both user and kitchen asks which account", async ({ page }) => {
    const phone = uniquePhone();
    await customerLogin(phone);
    await kitchenLogin(phone);
    await page.goto("/signin");
    await enterPhone(page, phone);
    await page.getByRole("button", { name: /continue/i }).click();
    await expect(page.getByRole("heading", { name: /which account/i })).toBeVisible();
    await page.getByRole("button", { name: /sign in as a user/i }).click();
    await typeOtp(page);
    await page.waitForURL(/\/explore/);
  });

  test("wrong OTP shows an error and lets you retry", async ({ page, diag }) => {
    diag.expectApiFailure(/otp\/verify/);
    const c = await customerLogin();
    await page.goto("/signin");
    await enterPhone(page, c.phone);
    await page.getByRole("button", { name: /continue/i }).click();
    await typeOtp(page, "000000");
    await expect(page.getByRole("alert").filter({ hasText: /.+/ })).toBeVisible();
    await expect(page).toHaveURL(/\/signin/);
    await typeOtp(page); // correct code works after a failure
    await page.waitForURL(/\/explore/);
  });

  test("OTP step: verify disabled until 6 digits, change number goes back, resend is throttled", async ({ page }) => {
    const c = await customerLogin();
    await page.goto("/signin");
    await enterPhone(page, c.phone);
    await page.getByRole("button", { name: /continue/i }).click();
    await expect(page.getByRole("button", { name: /verify and continue/i })).toBeDisabled();
    await expect(page.getByRole("button", { name: /resend otp in \d+s/i })).toBeDisabled();
    await page.getByRole("button", { name: /^change$/i }).click();
    await expect(page.getByLabel("Phone number")).toBeVisible();
  });

  test("OTP paste fills all boxes", async ({ page }) => {
    const c = await customerLogin();
    await page.goto("/signin");
    await enterPhone(page, c.phone);
    await page.getByRole("button", { name: /continue/i }).click();
    const first = page.getByLabel("Digit 1 of 6");
    await first.click();
    await first.evaluate((el, code) => {
      const dt = new DataTransfer();
      dt.setData("text", code);
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    }, OTP);
    await page.waitForURL(/\/explore/);
  });
});

test.describe("sign up", () => {
  test("customer: role -> phone -> OTP -> profile wizard -> explore @smoke", async ({ page }) => {
    const phone = uniquePhone();
    await page.goto("/signup");
    await page.getByRole("button", { name: /as a user/i }).click();
    await enterPhone(page, phone);
    await page.getByRole("button", { name: /send otp/i }).click();
    await typeOtp(page);
    await page.waitForURL(/\/signup\/details/);

    // Step 1: validation then success
    const save = page.getByRole("button", { name: /save and continue/i });
    await expect(save).toBeDisabled();
    await page.getByLabel(/full name/i).fill("E2E Signup User");
    await page.getByLabel(/email/i).fill("not-an-email");
    await save.click(); // native type=email validation blocks the submit
    await expect(page.getByLabel(/email/i)).toHaveJSProperty("validity.valid", false).catch(async () => {
      expect(await page.getByLabel(/email/i).evaluate((el) => (el as HTMLInputElement).validity.valid)).toBe(false);
    });
    await expect(page).toHaveURL(/\/signup\/details/);
    await page.getByLabel(/email/i).fill(`e2e.${Date.now()}@example.com`);
    await save.click();
    // Step 2: referral (skip), Step 3: location (skip)
    await expect(page.getByRole("heading", { name: /got a referral code/i })).toBeVisible();
    await page.getByRole("button", { name: /skip for now/i }).click();
    await expect(page.getByRole("heading", { name: /where should we deliver/i })).toBeVisible();
    await page.getByRole("button", { name: /skip for now/i }).click();
    await page.waitForURL(/\/explore/);
  });

  test("referral step rejects a bogus code but is skippable", async ({ page, diag }) => {
    diag.expectApiFailure(/referral\/redeem/);
    const c = await customerLogin(undefined, { complete: false });
    await page.addInitScript((t) => localStorage.setItem("fb_customer_tokens", JSON.stringify(t)), c.tokens);
    await page.goto("/signup/details");
    await page.getByLabel(/full name/i).fill("E2E Ref Tester");
    await page.getByRole("button", { name: /save and continue/i }).click();
    await page.getByLabel(/referral code/i).fill("NOSUCHCODE");
    await page.getByRole("button", { name: /apply|redeem|continue/i }).first().click();
    await expect(page.getByRole("alert").filter({ hasText: /.+/ }).first()).toBeVisible();
    await page.getByRole("button", { name: /skip for now/i }).click();
    await expect(page.getByRole("heading", { name: /where should we deliver/i })).toBeVisible();
  });

  test("kitchen: role -> phone -> OTP -> partner onboarding", async ({ page }) => {
    await page.goto("/signup?as=kitchen");
    await expect(page.getByRole("heading", { name: /register your kitchen/i })).toBeVisible();
    await enterPhone(page, uniquePhone());
    await page.getByRole("button", { name: /send otp/i }).click();
    await typeOtp(page);
    await page.waitForURL(/\/partner\/onboarding/);
    await settle(page);
    await expect(page.locator("body")).not.toContainText(/something went wrong/i);
  });

  test("signed-in customer visiting /signin or /signup is redirected away", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    await page.goto("/signin");
    await page.waitForURL(/\/explore/);
    await page.goto("/signup");
    await page.waitForURL(/\/explore/);
  });

  test("pending-profile customer is sent to /signup/details from guarded pages", async ({ page }) => {
    const c = await customerLogin(undefined, { complete: false });
    await page.addInitScript((t) => localStorage.setItem("fb_customer_tokens", JSON.stringify(t)), c.tokens);
    await page.goto("/orders");
    await page.waitForURL(/\/signup\/details/);
  });

  test("backend rejects OTP for malformed phone (API contract)", async () => {
    const api = await newApi();
    const r = await api.post("auth/otp/send", { data: { phone: "+911234567890" } });
    expect(r.status()).toBe(400);
    await api.dispose();
  });
});
