import type { RemixiconComponentType } from "@remixicon/react";
import type { ReactNode } from "react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: RemixiconComponentType;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border-button-default px-6 py-12 text-center">
      <Icon className="size-8 text-foreground-icon-tertiary" aria-hidden />
      <div className="flex flex-col gap-1">
        <p className="text-headline-medium text-text-primary">{title}</p>
        {description && <p className="text-body-regular text-text-secondary">{description}</p>}
      </div>
      {action}
    </div>
  );
}
