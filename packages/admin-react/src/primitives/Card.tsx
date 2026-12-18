import type { ComponentProps } from 'react';

import { cn } from '../utils/cn.js';

/** A panel, for what belongs together. */
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card"
      className={cn(
        'rounded-lg border bg-card p-6 text-card-foreground shadow-panel',
        className,
      )}
      {...props}
    />
  );
}
