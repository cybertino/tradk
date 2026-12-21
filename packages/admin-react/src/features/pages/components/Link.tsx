import type { ComponentProps, MouseEvent } from 'react';

import { useAdmin } from '../../../hooks/useAdmin.js';
import { cn } from '../../../utils/cn.js';

export interface LinkProps extends Omit<
  ComponentProps<'a'>,
  'href' | 'onClick'
> {
  /** A page's path, e.g. `/customers`. */
  to: string;
  current?: boolean;
  /** Scrolls to where the page was when it was left. */
  restoreScroll?: boolean;
}

export function Link({
  to,
  current,
  restoreScroll,
  className,
  ...props
}: LinkProps) {
  const { href, navigate } = useAdmin();

  function follow(event: MouseEvent): void {
    // Opening in a new tab is the browser's
    if (event.metaKey || event.ctrlKey || event.shiftKey) {
      return;
    }

    event.preventDefault();
    navigate(to, { restoreScroll });
  }

  return (
    <a
      {...props}
      href={href(to)}
      className={cn(
        'font-medium underline-offset-4 hover:underline',
        className,
      )}
      aria-current={current ? 'page' : undefined}
      onClick={follow}
    />
  );
}
