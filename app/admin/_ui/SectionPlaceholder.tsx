import { Hammer } from "lucide-react";
import { ADMIN_NAV_ITEMS } from "./adminNav";
import { EmptyState } from "./Feedback";
import { PageHeader, Card } from "./Display";

/** Temporary page body for a nav section. The section's agent replaces the page, not this component. */
export default function SectionPlaceholder({ href }: { href: string }) {
  const item = ADMIN_NAV_ITEMS.find((i) => i.href === href);
  return (
    <>
      <PageHeader title={item?.label ?? "Section"} description={item?.description} />
      <Card padded={false}>
        <EmptyState icon={<Hammer />} title="Coming together" description="This section is being built. The shell, navigation and data tools are ready for it." />
      </Card>
    </>
  );
}
