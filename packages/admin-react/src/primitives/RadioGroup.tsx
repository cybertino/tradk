import { Radio } from '@base-ui/react/radio';
import { RadioGroup as RadioGroupPrimitive } from '@base-ui/react/radio-group';

import { cn } from '../utils/cn.js';

export function RadioGroup<Value>(props: RadioGroupPrimitive.Props<Value>) {
  return <RadioGroupPrimitive data-slot="radio-group" {...props} />;
}

export function RadioGroupItem<Value>({
  className,
  ...props
}: Radio.Root.Props<Value>) {
  return (
    <Radio.Root
      data-slot="radio-group-item"
      className={cn(
        'grid size-4 shrink-0 place-content-center rounded-full border border-input bg-card shadow-xs transition-shadow outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 data-checked:border-primary data-disabled:cursor-not-allowed data-disabled:opacity-50 dark:bg-background',
        className,
      )}
      {...props}
    >
      <Radio.Indicator
        data-slot="radio-group-indicator"
        className="size-2 rounded-full bg-primary"
      />
    </Radio.Root>
  );
}
