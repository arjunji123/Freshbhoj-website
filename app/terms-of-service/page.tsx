import { getSupportContact } from "../../lib/publicApi";
import { formatLegalDate, getEditedLegal, markdownToLegalSections } from "../../lib/legalApi";
import LegalPage from "../Components/LegalPage";
import StaticTerms from "./StaticTerms";

/** Server-rendered and revalidated: shows the admin-edited text when the owner has saved one, else the built-in page. */
export const revalidate = 300;

export default async function TermsPage() {
  const edited = await getEditedLegal("terms");
  if (!edited) return <StaticTerms />;
  const contact = await getSupportContact();
  return (
    <LegalPage
      titleLead="Terms of"
      titleAccent="Service"
      intro="The terms that apply when you use FreshBhoj."
      updated={formatLegalDate(edited.updatedAt)}
      sections={markdownToLegalSections(edited.markdown, edited.title || "Terms of Service")}
      contactTitle="Questions about these terms?"
      contactText="Write to us and we will explain anything that is unclear."
      contactEmail={contact?.email ?? null}
    />
  );
}
