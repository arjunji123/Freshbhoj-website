import { getSupportContact } from "../../lib/publicApi";
import { formatLegalDate, getEditedLegal, markdownToLegalSections } from "../../lib/legalApi";
import LegalPage from "../Components/LegalPage";
import StaticPrivacy from "./StaticPrivacy";

/** Server-rendered and revalidated: shows the admin-edited text when the owner has saved one, else the built-in page. */
export const revalidate = 300;

export default async function PrivacyPage() {
  const edited = await getEditedLegal("privacy");
  if (!edited) return <StaticPrivacy />;
  const contact = await getSupportContact();
  return (
    <LegalPage
      titleLead="Privacy"
      titleAccent="Policy"
      intro="How FreshBhoj collects, uses and protects your personal data."
      updated={formatLegalDate(edited.updatedAt)}
      sections={markdownToLegalSections(edited.markdown, edited.title || "Privacy Policy")}
      contactTitle="Questions about your data?"
      contactText="Write to us and we will help."
      contactEmail={contact?.email ?? null}
    />
  );
}
