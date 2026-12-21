import type { ComponentProps } from 'react';

import { cn } from '../utils/cn.js';
import { Button } from './Button.js';

/** A header's button: an icon above a short label, as tall as the header. On a phone only the icon shows, in a square; the label stays its name. `render` makes it a link, as `<Button>`'s. */
export function HeaderButton({
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, 'variant' | 'size'>) {
  return (
    <Button
      variant="ghost"
      className={cn(
        "h-full min-h-14 min-w-18 flex-col gap-1 rounded-none px-4 text-xs focus-visible:ring-inset has-[>svg]:px-4 max-sm:min-h-0 max-sm:w-12 max-sm:min-w-12 max-sm:gap-0 max-sm:px-0 max-sm:text-[0px] max-sm:has-[>svg]:px-0 [&_svg:not([class*='size-'])]:size-5",
        className,
      )}
      {...props}
    />
  );
}
