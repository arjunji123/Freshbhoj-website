import type { Metadata } from "next";
import { getSupportContact } from "../../lib/publicApi";
import { formatLegalDate, getEditedLegal, markdownToLegalSections } from "../../lib/legalApi";
import LegalPage, { type LegalSectionData } from "../Components/LegalPage";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description: "How cancellations and refunds work on FreshBhoj, for single orders and meal-plan subscriptions.",
  alternates: { canonical: "https://freshbhoj.com/refund-policy" },
};

const sections: LegalSectionData[] = [
  {
    title: "The short version",
    content: [
      "Every FreshBhoj meal is cooked fresh by an independent kitchen after you order. That is why cancelling is free and easy until the kitchen accepts your order, and why it is usually not possible after the cooking has started.",
      "If something goes wrong that was not your fault, such as a kitchen cancelling, a wrong or missing item, or food that is not fit to eat, you get a refund.",
    ],
  },
  {
    title: "Cancelling a single order",
    content: ["What you can expect depends on where your order is when you cancel:"],
    bullets: [
      "Before the kitchen accepts it: you can cancel and you are refunded in full.",
      "After the kitchen accepts it: the kitchen has already started cooking, so the order usually cannot be cancelled for a refund.",
      "If the kitchen rejects or cancels your order: you are refunded in full automatically.",
      "If we cannot deliver your order for a reason on our side or the kitchen's side: you are refunded in full.",
    ],
  },
  {
    title: "When you are eligible for a refund",
    content: ["You can ask for a full or partial refund when:"],
    bullets: [
      "An item is missing or different from what you ordered.",
      "The food arrives spilled, spoiled or not fit to eat. Please share a clear photo when you contact us.",
      "The order is very late and you were not able to use it.",
      "You were charged more than once or charged the wrong amount.",
    ],
  },
  {
    title: "When a refund is not given",
    content: ["We cannot refund an order when:"],
    bullets: [
      "You change your mind after the kitchen has accepted the order.",
      "The delivery address or phone number you gave was wrong, or nobody was reachable to receive the food.",
      "You simply did not like the taste of a dish that was prepared as described. Please leave a review, as it helps the kitchen improve. If the dish had a real problem, contact us and we will look into it.",
    ],
  },
  {
    title: "Meal plans and subscriptions",
    content: [
      "Meal plans are delivered day by day by the kitchen you subscribed to. You can pause or skip a day from the app before the cut-off for that day's cooking.",
      "A day that the kitchen does not deliver, or that you could not receive because of an issue on our side, is refunded or credited for that day. Days already delivered are not refunded.",
      "If the kitchen declines to start your plan, you are not charged, or you are refunded for anything you have paid.",
    ],
  },
  {
    title: "How you get your refund",
    content: [
      "Refunds go back to the way you paid: your original payment method, or your FreshBhoj wallet if you paid from it.",
      "The time it takes to show up depends on your bank or payment provider. If you do not see it after a few working days, contact us and we will help you track it.",
    ],
  },
  {
    title: "For kitchen partners",
    content: [
      "When an order is refunded because of a kitchen-side problem, such as a rejected order, a missing item or food quality, the refunded amount is not part of your payout for that order. Orders that are delivered and not disputed are paid out as normal.",
    ],
  },
  {
    title: "How to ask for a refund",
    content: [
      "Contact our support team from the app, or email us with your order details and, where relevant, a photo. We will review it and reply as soon as we can. Our decision will be explained in plain words.",
      "We may update this policy as FreshBhoj grows. The date at the top shows when it last changed.",
    ],
  },
];

export const revalidate = 600;

export default async function RefundPolicyPage() {
  const [contact, edited] = await Promise.all([getSupportContact(), getEditedLegal("refund")]);
  return (
    <LegalPage
      titleLead="Refund &"
      titleAccent="Cancellation Policy"
      intro="When you can cancel, when you get your money back, and how. Plain language, no surprises."
      updated={edited ? formatLegalDate(edited.updatedAt) : "December 5, 2026"}
      sections={edited ? markdownToLegalSections(edited.markdown, edited.title || "Refund & Cancellation Policy") : sections}
      contactTitle="Need help with an order?"
      contactText="Send us your order details and we will sort it out."
      contactEmail={contact?.email ?? null}
    />
  );
}
