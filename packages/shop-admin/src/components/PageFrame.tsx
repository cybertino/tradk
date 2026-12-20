import type { ReactNode } from 'react';

/** For a page with little on it, e.g. one short form: its panels under each other, in the middle and not too wide. */
export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 *:max-w-none">
      {children}
    </div>
  );
}
