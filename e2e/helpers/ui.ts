import { expect, type Page } from "@playwright/test";
import { OTP } from "./api";

/** Type the 6-digit code into the segmented OtpInput (auto-submits on completion). */
export async function typeOtp(page: Page, code = OTP) {
  const first = page.getByLabel("Digit 1 of 6");
  await expect(first).toBeVisible();
  await first.click();
  await page.keyboard.type(code, { delay: 20 });
}

export async function enterPhone(page: Page, phoneE164: string) {
  const digits = phoneE164.replace(/^\+91/, "");
  await page.getByLabel("Phone number").fill(digits);
}

export const money = (s: string) => Number((s.match(/[\d,]+(\.\d+)?/)?.[0] ?? "0").replace(/,/g, ""));
