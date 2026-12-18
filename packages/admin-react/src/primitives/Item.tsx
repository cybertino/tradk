import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';

import { cn } from '../utils/cn.js';

export const itemVariants = cva(
  'flex flex-wrap items-center text-sm transition-colors outline-none',
  {
    variants: {
      variant: {
        default: 'bg-transparent',
        outline: 'rounded-md border bg-card',
        muted: 'bg-muted/50',
      },
      size: {
        default: 'gap-4 px-4 py-3',
        sm: 'gap-2.5 px-4 py-2.5',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

/** A row of a list: its content, then what's next to it. */
export function Item({
  className,
  variant,
  size,
  ...props
}: ComponentProps<'div'> & VariantProps<typeof itemVariants>) {
  return (
    <div
      data-slot="item"
      className={cn(itemVariants({ variant, size, className }))}
      {...props}
    />
  );
}

/** A list: a panel with a line between its rows. */
export function ItemGroup({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="item-group"
      className={cn(
        'flex flex-col divide-y overflow-hidden rounded-lg border bg-card text-card-foreground shadow-panel *:data-[slot=skeleton]:rounded-none',
        className,
      )}
      {...props}
    />
  );
}

export function ItemContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="item-content"
      className={cn('flex flex-1 flex-col gap-1', className)}
      {...props}
    />
  );
}

export function ItemTitle({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="item-title"
      className={cn(
        'flex w-fit items-center gap-2 text-sm leading-snug font-medium',
        className,
      )}
      {...props}
    />
  );
}

export function ItemDescription({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      data-slot="item-description"
      className={cn(
        'line-clamp-2 text-sm leading-normal font-normal text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}

export function ItemActions({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="item-actions"
      className={cn('flex items-center gap-2', className)}
      {...props}
    />
  );
}
