import { Button, SidePanelFlyout, SidePanelGroup } from '@tradk/admin-react';
import {
  Button as IconButton,
  Checkbox,
  cn,
} from '@tradk/admin-react/primitives';
import { ListPlusIcon } from 'lucide-react';
import { useState } from 'react';

import type { DraftOption, ValueIds } from '../utils/productDraft.js';

interface RowsPickerProps {
  /** Those that the rows are combinations of. */
  options: DraftOption[];
  /** The rows that can be added. Without any, there's no button. */
  missing: ValueIds[];
  onAdd(rows: ValueIds[]): void;
  open: boolean;
  onOpenChange(open: boolean): void;
}

/** A button that opens a choice of values, to add the rows with them. Most combinations aren't sold, so not all are there. */
export function RowsPicker({
  options,
  missing,
  onAdd,
  open,
  onOpenChange,
}: RowsPickerProps) {
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const picked = missing.filter((row) =>
    Object.values(row).every((id) => pickedIds.includes(id)),
  );

  function start(): void {
    setPickedIds([]);
    onOpenChange(true);
  }

  function confirm(): void {
    onAdd(picked);
    onOpenChange(false);
  }

  return (
    <>
      {missing.length > 0 && (
        <IconButton
          type="button"
          variant="outline"
          size="icon"
          aria-label="Add rows"
          aria-haspopup="dialog"
          aria-expanded={open}
          title="Add rows"
          onClick={start}
        >
          <ListPlusIcon />
        </IconButton>
      )}

      <SidePanelFlyout
        open={open}
        title="Add rows"
        onClose={() => onOpenChange(false)}
        footer={
          <Button
            intent="primary"
            disabled={picked.length === 0}
            onPress={confirm}
          >
            Confirm
          </Button>
        }
      >
        {options.length > 1 && (
          <p className="px-1 text-xs text-muted-foreground">
            Select values of each option. Every combination of them gets a row.
          </p>
        )}

        {options.map((option) => (
          <ValueChoices
            key={option.id}
            option={option}
            missing={missing}
            pickedIds={pickedIds}
            onChange={setPickedIds}
          />
        ))}
      </SidePanelFlyout>
    </>
  );
}

interface ValueChoicesProps {
  option: DraftOption;
  missing: ValueIds[];
  pickedIds: string[];
  onChange(pickedIds: string[]): void;
}

function ValueChoices({
  option,
  missing,
  pickedIds,
  onChange,
}: ValueChoicesProps) {
  return (
    <SidePanelGroup title={option.name}>
      {option.values.map(({ id, name }) => (
        <ValueChoice
          key={id}
          name={name}
          picked={pickedIds.includes(id)}
          complete={!missing.some((row) => row[option.id] === id)}
          onChange={(picked) =>
            onChange(
              picked
                ? [...pickedIds, id]
                : pickedIds.filter((other) => other !== id),
            )
          }
        />
      ))}
    </SidePanelGroup>
  );
}

interface ValueChoiceProps {
  name: string;
  picked: boolean;
  /** All rows with it are there already. */
  complete: boolean;
  onChange(picked: boolean): void;
}

function ValueChoice({ name, picked, complete, onChange }: ValueChoiceProps) {
  return (
    <label
      className={cn(
        'flex items-center gap-3',
        complete
          ? 'text-muted-foreground'
          : 'cursor-pointer hover:bg-foreground/4',
      )}
    >
      <Checkbox
        aria-label={name}
        disabled={complete}
        checked={picked || complete}
        onCheckedChange={onChange}
      />
      <span className="min-w-0 truncate font-medium">{name}</span>
    </label>
  );
}
