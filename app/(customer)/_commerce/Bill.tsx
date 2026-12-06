import type { PriceBreakdown } from "../../../lib/commerceTypes";
import { Row, card, inr } from "./ui";

/** Price breakdown from the server's cart quote (items, discount, GST, delivery, coins, total). */
export default function Bill({ pricing, couponCode, coinsApplied, title = "Bill details" }: { pricing: PriceBreakdown; couponCode?: string | null; coinsApplied?: number; title?: string }) {
  const quoted = pricing.isQuoted !== false;
  return (
    <section className={`${card} p-5 sm:p-6`} aria-label={title}>
      <h2 className="font-extrabold text-lg mb-4">{title}</h2>
      <div className="grid gap-2.5">
        <Row label="Items total" value={inr(pricing.itemsTotal)} />
        {pricing.couponDiscount > 0 ? <Row tone="green" label={`Coupon${couponCode ? ` (${couponCode})` : ""}`} value={`- ${inr(pricing.couponDiscount)}`} /> : null}
        {pricing.coinDiscount > 0 ? <Row tone="green" label={`FreshBhoj Coins${coinsApplied ? ` (${coinsApplied})` : ""}`} value={`- ${inr(pricing.coinDiscount)}`} /> : null}
        <Row label="GST and taxes" value={quoted ? inr(pricing.taxes) : "Calculated at checkout"} />
        <Row
          label="Delivery fee"
          value={!quoted ? "Calculated at checkout" : pricing.freeDeliveryApplied || pricing.deliveryFee === 0 ? <span className="text-[#12865F] font-extrabold">Free</span> : inr(pricing.deliveryFee)}
        />
        {pricing.tipAmount && pricing.tipAmount > 0 ? <Row label="Tip for the kitchen" value={inr(pricing.tipAmount)} /> : null}
        <div className="border-t border-dashed border-slate-200 my-1.5" />
        <Row strong label={quoted ? "To pay" : "Subtotal"} value={inr(pricing.totalAmount)} />
      </div>
      {quoted && !pricing.freeDeliveryApplied && pricing.amountToFreeDelivery > 0 ? (
        <p className="mt-4 text-xs font-bold text-[#0C4A38] bg-[#EEFBF4] rounded-xl px-3 py-2">Add {inr(pricing.amountToFreeDelivery)} more for free delivery</p>
      ) : null}
    </section>
  );
}
