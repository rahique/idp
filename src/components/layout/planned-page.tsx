import { RiHammerLine } from "@remixicon/react";
import { EmptyState } from "@/components/boards/empty-state";
import { PageHeader } from "./page-header";

/** Placeholder for a page whose feature lands in a later phase (see README roadmap). */
export function PlannedPage({ title, description, plan }: { title: string; description: string; plan: string }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState icon={RiHammerLine} title="Coming in a later phase" description={plan} />
    </>
  );
}
