import { PlusIcon } from 'lucide-react';

interface AddRowProps {
  children: string;
  onPress(): void;
}

/** The last row of a list, where the new item will be. Its icon is under the handles of a `<Sortable>`. */
export function AddRow({ children, onPress }: AddRowProps) {
  return (
    <button
      type="button"
      className="flex min-h-11 w-full items-center p-0! text-left text-sm text-muted-foreground transition-colors outline-none hover:bg-foreground/4 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset"
      onClick={onPress}
    >
      <span className="grid w-9 shrink-0 place-content-center">
        <PlusIcon className="size-4" />
      </span>
      <span className="pl-1.5">{children}</span>
    </button>
  );
}
