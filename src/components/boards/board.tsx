import type { ReactNode } from "react";
import { cx } from "@/utils/cx";

/** The base surface every dashboard panel sits on. */
export function Board({
  title,
  actions,
  children,
  className,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(
        "flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5",
        className,
      )}
    >
      {(title || actions) && (
        <div className="flex items-center justify-between gap-2">
          {title && <h2 className="text-headline-medium text-text-primary">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
