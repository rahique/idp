import type { RemixiconComponentType } from "@remixicon/react";
import type { ReactNode } from "react";
import { cx } from "@/utils/cx";

/** One headline number. `tone` colours the value only when it needs attention. */
export function StatBoard({
  icon: Icon,
  label,
  value,
  detail,
  tone = "default",
}: {
  icon: RemixiconComponentType;
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  tone?: "default" | "attention";
}) {
  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-4">
      <div className="flex items-center gap-2 text-text-secondary">
        <Icon className="size-4 text-foreground-icon-tertiary" aria-hidden />
        <h2 className="text-body-2-medium">{label}</h2>
      </div>
      <p className={cx("text-title-2-semibold", tone === "attention" ? "text-text-error-primary" : "text-text-primary")}>
        {value}
      </p>
      {detail && <p className="text-caption-1-regular text-text-tertiary">{detail}</p>}
    </section>
  );
}
