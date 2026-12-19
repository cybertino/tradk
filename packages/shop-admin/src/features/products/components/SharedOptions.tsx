import { Button, SidePanelGroup, SidePanelSubView } from '@tradk/admin-react';
import { Badge, Checkbox, cn } from '@tradk/admin-react/primitives';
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
  onPick(options: DraftOption[]): void;
}

/** A button that opens the shared options which the product doesn't have yet, to add one or more of them. */
export function SharedOptionPicker({
  shared,
  options,
  onPick,
}: SharedOptionPickerProps) {
  const [open, setOpen] = useState(false);
  const [pickedIds, setPickedIds] = useState<string[]>([]);

  // As it was when opened, so the picked ones are still there while it slides out
  const [choices, setChoices] = useState<BaseProductOption[]>([]);

  function handleOpenChange(next: boolean): void {
    if (next) {
      setChoices(freeOptions(shared, options));
      setPickedIds([]);
    }

    setOpen(next);
  }

  function confirm(): void {
    const picked = choices.filter(({ id }) => pickedIds.includes(id));

    setOpen(false);
    onPick(picked.map(sharedOption));
  }

  return (
    <SidePanelSubView
      title="Add shared options"
      button={
        <>
          <PlusIcon />
          Add shared options
        </>
      }
      open={open}
      onOpenChange={handleOpenChange}
      footer={
        choices.length > 0 && (
          <Button
            intent="primary"
            disabled={pickedIds.length === 0}
            onPress={confirm}
          >
            Confirm
          </Button>
        )
      }
    >
      <Choices
        choices={choices}
        pickedIds={pickedIds}
        onChange={setPickedIds}
      />
    </SidePanelSubView>
  );
}

/** Those with values that the product doesn't have, nor another option with the same code. */
function freeOptions(
  shared: BaseProductOption[],
  options: DraftOption[],
): BaseProductOption[] {
  const codes = options.map(codeOf);

  return shared.filter(
    ({ code, values }) => values.length > 0 && !codes.includes(code),
  );
}

interface ChoicesProps {
  choices: BaseProductOption[];
  pickedIds: string[];
  onChange(pickedIds: string[]): void;
}

function Choices({ choices, pickedIds, onChange }: ChoicesProps) {
  if (choices.length === 0) {
    return (
      <p className="px-1 text-xs text-muted-foreground">
        There are no shared options that the product doesn't have.
      </p>
    );
  }

  return (
    <SidePanelGroup title="Select options">
      {choices.map((option) => (
        <Choice
          key={option.id}
          option={option}
          picked={pickedIds.includes(option.id)}
          onChange={(picked) =>
            onChange(
              picked
                ? [...pickedIds, option.id]
                : pickedIds.filter((id) => id !== option.id),
            )
          }
        />
      ))}
    </SidePanelGroup>
  );
}

interface ChoiceProps {
  option: BaseProductOption;
  picked: boolean;
  onChange(picked: boolean): void;
}

/** The whole row picks the option, which expands it to show its values. */
function Choice({ option, picked, onChange }: ChoiceProps) {
  return (
    <label className="flex cursor-pointer items-start gap-3 hover:bg-foreground/4">
      <Checkbox
        aria-label={option.name}
        className="mt-0.5"
        checked={picked}
        onCheckedChange={onChange}
      />

      <span className="min-w-0 flex-1">
        <span className="font-medium">{option.name}</span>
        <ChoiceValues option={option} shown={picked} />
      </span>
    </label>
  );
}

interface ChoiceValuesProps {
  option: BaseProductOption;
  shown: boolean;
}

function ChoiceValues({ option, shown }: ChoiceValuesProps) {
  return (
    <span
      aria-hidden={!shown}
      className={cn(
        'grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none',
        shown ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
      )}
    >
      <span className="min-h-0 overflow-hidden">
        <span className="flex flex-wrap gap-1 pt-2">
          {option.values.map(({ id, name }) => (
            <Badge
              key={id}
              variant="outline"
              className="border-primary bg-primary/20 text-foreground"
            >
              {name}
            </Badge>
          ))}
        </span>
      </span>
    </span>
  );
}
