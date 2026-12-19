import type { ReactNode } from 'react';

interface PageColumnsProps {
  /** The page's main form. */
  children: ReactNode;
  /** At its right, or below it where there's little room. */
  aside: ReactNode;
}

/** Two panels of the same height, together as wide as the sections below them. */
export function PageColumns({ children, aside }: PageColumnsProps) {
  return (
    <div className="@container">
      <div className="grid gap-6 *:max-w-none @lg:grid-cols-[minmax(0,2fr)_minmax(14rem,1fr)]">
        {children}
        {aside}
      </div>
    </div>
  );
}
