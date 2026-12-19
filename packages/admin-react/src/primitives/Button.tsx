import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../utils/cn.js';

export const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md border border-transparent font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-65 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground hover:bg-[color-mix(in_oklab,var(--primary),black_22%)]',
        destructive:
          'bg-destructive text-white hover:bg-[color-mix(in_oklab,var(--destructive),black_22%)] focus-visible:ring-destructive/50 dark:bg-[color-mix(in_oklab,var(--destructive),black_22%)] dark:hover:bg-[color-mix(in_oklab,var(--destructive),black_40%)]',
        outline:
          'border-foreground/15 text-foreground hover:border-foreground/30 hover:bg-foreground/8 active:bg-foreground/12 dark:hover:border-primary dark:hover:bg-primary/15 dark:hover:text-[color-mix(in_oklab,var(--primary),white_35%)]',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost:
          'hover:bg-foreground/8 hover:text-foreground dark:hover:bg-primary/15 dark:hover:text-[color-mix(in_oklab,var(--primary),white_35%)]',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4.5 text-sm has-[>svg]:px-4',
        sm: 'h-8 gap-1.5 px-3 text-[0.8125rem] has-[>svg]:px-2.5',
        lg: 'h-10 px-6 text-base has-[>svg]:px-5',
        icon: 'size-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

/** `render` makes it another element that looks the same, e.g. a link: `render={<a href="/" />}`. */
export function Button({
  className,
  variant,
  size,
  render,
  ...props
}: useRender.ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return useRender({
    defaultTagName: 'button',
    render,
    state: { slot: 'button', variant: variant ?? 'default' },
    props: mergeProps<'button'>(
      { className: cn(buttonVariants({ variant, size, className })) },
      props,
    ),
  });
}
