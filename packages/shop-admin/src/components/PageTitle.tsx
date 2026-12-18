import type { ReactNode } from 'react';

/** The page's heading, and what's next to it, e.g. a button. */
export function PageTitle({
  children,
  actions,
}: {
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex min-h-9 items-center justify-between gap-4">
      <h1 className="text-lg font-semibold tracking-wide uppercase">
        {children}
      </h1>
      {actions}
    </div>
  );
}
