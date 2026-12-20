import { Checkbox } from '@tradk/admin-react/primitives';

interface ValueChoiceProps {
  name: string;
  checked: boolean;
  onChange(checked: boolean): void;
}

/** In a `<SidePanelGroup>`: a facet's value. The whole row checks it. */
export function ValueChoice({ name, checked, onChange }: ValueChoiceProps) {
  return (
    <label className="flex cursor-pointer items-center gap-3 hover:bg-foreground/4">
      <Checkbox
        aria-label={name}
        checked={checked}
        onCheckedChange={onChange}
      />
      <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
    </label>
  );
}
