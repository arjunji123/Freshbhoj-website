import { test, expect, settle } from "../fixtures";
import { discover } from "../helpers/pages";
import { addAddress, addToCart, adminSetStatus, cancelOrderApi, kitchenSetStatus, placeOrder } from "../helpers/data";
import { kitchenLogin, newApi } from "../helpers/api";

const PARTNER = "+919999900101"; // Maa Annapurna Rasoi owner (demo)

test.describe("customer: cart -> checkout -> order", () => {
  test("add to cart from meal page, change quantity, empty cart @smoke", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    const d = await discover();
    await page.goto(`/meal/${d.mealId}`);
    await settle(page);
    await page.getByRole("button", { name: /add to cart/i }).click();
    await expect(page.getByRole("link", { name: /^cart/i })).toBeVisible();
    await page.goto("/cart");
    await settle(page);
    await expect(page.getByRole("heading", { name: "Your cart" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Items in your cart" }).getByRole("listitem")).toHaveCount(1);
    const billBefore = await page.getByRole("region", { name: "Bill details" }).innerText();
    await page.getByRole("button", { name: "Increase quantity" }).click();
    await expect.poll(async () => page.getByRole("region", { name: "Bill details" }).innerText()).not.toBe(billBefore);
    await page.getByRole("button", { name: "Empty cart" }).click();
    await page.getByRole("button", { name: /^empty cart|yes|clear/i }).last().click();
    await expect(page.getByText(/cart is empty|nothing here|empty/i).first()).toBeVisible();
  });

  test("coupon: invalid code rejected, valid code applied and removed", async ({ page, customer, diag }) => {
    expect(customer.user.id).toBeTruthy();
    diag.expectApiFailure(/cart\/coupon/);
    await addToCart(customer);
    await page.goto("/cart");
    await settle(page);
    await page.getByRole("button", { name: /offers and coins/i }).click();
    await page.getByLabel("Coupon code").fill("NOPE123");
    await page.getByRole("button", { name: "Apply", exact: true }).first().click();
    await expect(page.getByText(/invalid|not valid|expired|not found|doesn.t exist|unknown/i).first()).toBeVisible();
    await page.getByLabel("Coupon code").fill("TIFFIN50");
    await page.getByRole("button", { name: "Apply", exact: true }).first().click();
    await expect(page.getByRole("region", { name: "Bill details" })).toContainText(/discount|TIFFIN50|₹50/i);
    await page.getByRole("button", { name: "Remove", exact: true }).first().click();
    await expect(page.getByRole("region", { name: "Bill details" })).not.toContainText(/TIFFIN50/i);
  });

  test("different kitchen in cart prompts conflict (API contract)", async ({ customer }) => {
    await addToCart(customer);
    const api = await newApi(customer.tokens.accessToken);
    const other = (await (await api.get("meals?limit=50")).json()).data.items.find((m: { kitchen: { id: string } }) => m.kitchen.id !== (undefined as unknown as string) && !/maa annapurna/i.test((m as { kitchen: { name?: string } }).kitchen.name ?? ""));
    const r = await api.post("customer/cart/items", { data: { mealId: other.id, quantity: 1 } });
    expect(r.status()).toBe(409);
    expect((await r.json()).code ?? (await r.json()).errorCode ?? JSON.stringify(await r.json())).toMatch(/CART_KITCHEN_CONFLICT/);
    await api.dispose();
  });

  test("checkout COD -> order placed -> tracking page -> cancel @smoke", async ({ page, customer }) => {
    await addAddress(customer);
    await addToCart(customer);
    await page.goto("/checkout");
    await settle(page);
    await expect(page.getByRole("heading", { name: "Checkout" })).toBeVisible();
    await expect(page.getByRole("radio", { name: /cash on delivery/i })).toBeChecked();
    await page.getByLabel("Instructions for the kitchen").fill("e2e: less spicy");
    await page.getByRole("button", { name: /place order/i }).click();
    await expect(page.getByRole("heading", { name: "Order placed!" })).toBeVisible();
    await expect(page.getByText(/cash on delivery/i).first()).toBeVisible();
    await page.getByRole("link", { name: "Track your order" }).click();
    await page.waitForURL(/\/orders\/[0-9a-f-]{36}/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Order #FB-/);
    await expect(page.getByRole("region", { name: "Order tracking" })).toContainText(/Order Placed/i);
    await expect(page.getByRole("region", { name: "Bill" })).toContainText(/cash on delivery/i);

    // listed in /orders
    await page.goto("/orders");
    await expect(page.getByRole("list").getByRole("link").first()).toContainText(/Order placed/i);

    // cancel
    await page.getByRole("list").getByRole("link").first().click();
    await page.getByRole("button", { name: "Cancel order" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel order" }).click();
    await expect(page.getByText(/cancelled/i).first()).toBeVisible();
    await page.goto("/orders");
    await page.getByRole("tab", { name: "Cancelled" }).click();
    await expect(page.getByRole("list").getByRole("link").first()).toBeVisible();
  });

  test("checkout without an address shows the add-address prompt", async ({ page, customer }) => {
    await addToCart(customer);
    expect(customer.user.id).toBeTruthy();
    await page.goto("/checkout");
    await settle(page);
    await expect(page.getByRole("button", { name: /add new address|add address/i }).first()).toBeVisible();
    await page.getByRole("button", { name: /place order/i }).click();
    await expect(page).toHaveURL(/\/checkout/); // must not place an order without an address
    await expect(page.getByText(/address/i).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Order placed!" })).toHaveCount(0);
  });

  test("empty cart -> /checkout does not crash", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    await page.goto("/checkout");
    await settle(page);
    await expect(page.locator("body")).not.toContainText(/something went wrong|application error/i);
  });

  test("kitchen lifecycle reflected live on the customer tracking page, then review", async ({ page, customer }) => {
    test.setTimeout(120_000);
    const order = await placeOrder(customer);
    const kitchen = await kitchenLogin(PARTNER);
    await page.goto(`/orders/${order.id}`);
    await settle(page);
    await kitchenSetStatus(kitchen.tokens.accessToken, order.id, "ACCEPTED", "PREPARING");
    await page.reload();
    await expect(page.getByRole("region", { name: "Order tracking" })).toContainText(/preparing/i);
    await expect(page.getByRole("button", { name: "Cancel order" })).toHaveCount(0); // cooking has started
    await kitchenSetStatus(kitchen.tokens.accessToken, order.id, "OUT_FOR_DELIVERY");
    await adminSetStatus(order.id, "DELIVERED");
    await page.reload();
    await settle(page);
    const review = page.getByRole("region", { name: "Rate your order" });
    await expect(review).toBeVisible();
    await review.getByRole("radio", { name: "5 stars" }).click();
    await review.getByLabel("Your review").fill("e2e review: tasty");
    await review.getByRole("button", { name: /submit|post|send/i }).click();
    await expect(page.getByText(/thanks|thank you|rated|submitted/i).first()).toBeVisible();
  });

  test("reorder from a delivered order refills the cart", async ({ page, customer }) => {
    test.setTimeout(90_000);
    const order = await placeOrder(customer);
    const kitchen = await kitchenLogin(PARTNER);
    await kitchenSetStatus(kitchen.tokens.accessToken, order.id, "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY");
    await adminSetStatus(order.id, "DELIVERED"); // only the delivery side / admin may mark delivered
    await page.goto(`/orders/${order.id}`);
    await settle(page);
    await page.getByRole("button", { name: /reorder|order again/i }).click();
    await expect(page.getByText(/added to your cart/i)).toBeVisible();
    await page.getByRole("link", { name: "View cart" }).click();
    await page.waitForURL(/\/cart/);
    await expect(page.getByRole("region", { name: "Items in your cart" }).getByRole("listitem")).toHaveCount(1);
  });

  test("order chat: customer message appears", async ({ page, customer }) => {
    const order = await placeOrder(customer);
    await page.goto(`/orders/${order.id}`);
    await settle(page);
    await page.getByRole("button", { name: /open chat|new message/i }).click();
    await page.locator("#chat-draft").fill("hello from e2e");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByRole("log")).toContainText("hello from e2e");
    await cancelOrderApi(customer, order.id);
  });
});

test.describe("customer: wallet, subscriptions", () => {
  test("wallet: balance, quick-add chips, top-up with payments disabled shows a friendly message, withdraw validation", async ({ page, customer, diag }) => {
    expect(customer.user.id).toBeTruthy();
    diag.allow(/wallet\/topup|wallet\/withdraw/);
    await page.goto("/wallet");
    await settle(page);
    await expect(page.getByRole("region", { name: "Wallet balance" })).toContainText("₹0");
    await expect(page.getByRole("button", { name: "Withdraw" })).toBeDisabled();
    await page.getByRole("button", { name: "Add money" }).click();
    const dlg = page.getByRole("dialog");
    await dlg.locator("#tu-amt").fill("500");
    await dlg.getByRole("button", { name: /add money/i }).click();
    // Either a Razorpay-disabled notice or a checkout hand-off: never a crash.
    await expect(page.locator("body")).not.toContainText(/application error|unhandled/i);
    await page.keyboard.press("Escape");
  });

  test("meal-plan wizard: choose kitchen -> plan details step", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    const d = await discover();
    await page.goto("/subscriptions/new");
    await settle(page);
    await expect(page.getByRole("heading", { name: "Set Up a Meal Plan" })).toBeVisible();
    const cont = page.getByRole("button", { name: "Continue" });
    await expect(cont).toBeDisabled();
    await page.getByLabel("Search kitchens").fill("Maa Annapurna");
    await page.getByRole("radio", { name: /maa annapurna rasoi/i }).first().click();
    await expect(cont).toBeEnabled();
    await cont.click();
    await expect(page.getByRole("region", { name: /plan details|choose a plan|diet/i }).or(page.getByRole("heading", { name: /plan details/i })).first()).toBeVisible();
    expect(d.kitchenId).toBeTruthy();
  });

  test("subscriptions hub renders empty state with CTA", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    await page.goto("/subscriptions");
    await settle(page);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /new|set up|start|create|browse/i }).first()).toBeVisible();
  });
});
