import type { MouseEvent, ReactNode } from 'react';

import { useAdmin } from '../../../hooks/useAdmin.js';

export interface LinkProps {
  /** A page's path, e.g. `/customers`. */
  to: string;
  current?: boolean;
  children: ReactNode;
}

export function Link({ to, current, children }: LinkProps) {
  const { href, navigate } = useAdmin();

  function follow(event: MouseEvent): void {
    // Opening in a new tab is the browser's
    if (event.metaKey || event.ctrlKey || event.shiftKey) {
      return;
    }

    event.preventDefault();
    navigate(to);
  }

  return (
    <a
      href={href(to)}
      aria-current={current ? 'page' : undefined}
      onClick={follow}
    >
      {children}
    </a>
  );
}
