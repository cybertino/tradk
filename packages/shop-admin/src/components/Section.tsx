import type { ReactNode } from 'react';

interface SectionProps {
  title?: string;
  /** What can be done with the whole section: buttons and small inputs, next to its heading. */
  actions?: ReactNode;
  children: ReactNode;
}

/** A part of a page, with its heading and actions if it has them. */
export function Section({ title, actions, children }: SectionProps) {
  return (
    <section className="mt-8 space-y-3 first:mt-0">
      {(title || actions) && (
        <div className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-2">
          {title && <h2 className="text-base font-semibold">{title}</h2>}

          {actions && (
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
              {actions}
            </div>
          )}
        </div>
      )}

      {children}
    </section>
  );
}
