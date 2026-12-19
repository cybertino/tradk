import { SidePanelGroup, SidePanelSubView } from '@tradk/admin-react';
import { cn } from '@tradk/admin-react/primitives';
import { PlusIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import type { BaseProductOption } from '../product.types.js';
import {
  codeOf,
  type DraftOption,
  ownCopy,
  sharedOption,
} from '../utils/productDraft.js';
import { OptionEditor } from './OptionEditor.js';

interface SharedOptionProps {
  option: DraftOption;
  /** All that the product has. */
  options: DraftOption[];
  aside: ReactNode;
  /** With a copy that only the product will have. */
  onCustomize(option: DraftOption): void;
}

/** A row that opens the option: its values, which can only be changed in a copy. */
export function SharedOption({
  option,
  options,
  aside,
  onCustomize,
}: SharedOptionProps) {
  return (
    <SidePanelSubView title={option.name} aside={aside}>
      <SidePanelGroup title="Option values">
        {option.values.map(({ id, name }) => (
          <div key={id}>{name}</div>
        ))}
      </SidePanelGroup>

      <SidePanelGroup>
        <OptionEditor
          title="Customize"
          summary="A copy for this product only"
          start={() => ownCopy(option)}
          options={options}
          onConfirm={onCustomize}
        />
      </SidePanelGroup>
    </SidePanelSubView>
  );
}

interface SharedOptionPickerProps {
  shared: BaseProductOption[];
  options: DraftOption[];
  onPick(option: DraftOption): void;
}

/** A button that opens the shared options which the product doesn't have yet. Picking one goes back. */
export function SharedOptionPicker({
  shared,
  options,
  onPick,
}: SharedOptionPickerProps) {
  const [open, setOpen] = useState(false);
  const codes = options.map(codeOf);
  const free = shared.filter(
    ({ code, values }) => values.length > 0 && !codes.includes(code),
  );

  return (
    <SidePanelSubView
      title="Shared options"
      button={
        <>
          <PlusIcon />
          Add shared option
        </>
      }
      open={open}
      onOpenChange={setOpen}
    >
      <Choices
        free={free}
        onPick={(option) => {
          onPick(sharedOption(option));
          setOpen(false);
        }}
      />
    </SidePanelSubView>
  );
}

interface ChoicesProps {
  free: BaseProductOption[];
  onPick(option: BaseProductOption): void;
}

/** The list stays as it was when it was opened, so the picked one is still there while it slides out. */
function Choices({ free, onPick }: ChoicesProps) {
  const [choices] = useState(free);
  const [pickedId, setPickedId] = useState<string>();

  function pick(option: BaseProductOption): void {
    if (pickedId === undefined) {
      setPickedId(option.id);
      onPick(option);
    }
  }

  if (choices.length === 0) {
    return (
      <p className="px-1 text-xs text-muted-foreground">
        There are no shared options that the product doesn't have.
      </p>
    );
  }

  return (
    <SidePanelGroup title="Select an option">
      {choices.map((option) => (
        <button
          key={option.id}
          type="button"
          className="flex w-full cursor-pointer items-center gap-3 text-left font-medium outline-none hover:bg-foreground/4 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset"
          onClick={() => pick(option)}
        >
          <span className="grid size-4 shrink-0 place-content-center rounded-full border border-input bg-background">
            <span
              className={cn(
                'size-2 rounded-full',
                option.id === pickedId && 'bg-primary',
              )}
            />
          </span>
          {option.name}
        </button>
      ))}
    </SidePanelGroup>
  );
}
