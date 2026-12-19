import { Button, SidePanelFlyout, SidePanelGroup } from '@tradk/admin-react';
import {
  Button as IconButton,
  RadioGroup,
  RadioGroupItem,
} from '@tradk/admin-react/primitives';
import { Columns3Icon } from 'lucide-react';
import { useState } from 'react';

import type { DraftOption } from '../utils/productDraft.js';

interface ColumnsPickerProps {
  options: DraftOption[];
  /** The id of the option whose values are the columns. */
  value: string;
  onChange(id: string): void;
  open: boolean;
  onOpenChange(open: boolean): void;
}

/** A button that opens a choice of the option whose values are the matrix's columns. */
export function ColumnsPicker({
  options,
  value,
  onChange,
  open,
  onOpenChange,
}: ColumnsPickerProps) {
  const [chosen, setChosen] = useState(value);

  function start(): void {
    setChosen(value);
    onOpenChange(true);
  }

  function confirm(): void {
    onChange(chosen);
    onOpenChange(false);
  }

  return (
    <>
      <IconButton
        type="button"
        variant="outline"
        size="icon"
        aria-label="Columns"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Columns"
        onClick={start}
      >
        <Columns3Icon />
      </IconButton>

      <SidePanelFlyout
        open={open}
        title="Columns"
        onClose={() => onOpenChange(false)}
        footer={
          <Button intent="primary" onPress={confirm}>
            Confirm
          </Button>
        }
      >
        <RadioGroup
          aria-label="Columns"
          value={chosen}
          onValueChange={setChosen}
        >
          <SidePanelGroup title="Select an option">
            {options.map(({ id, name }) => (
              <label
                key={id}
                className="flex cursor-pointer items-center gap-3 hover:bg-foreground/4"
              >
                <RadioGroupItem value={id} aria-label={name} />
                <span className="min-w-0 truncate font-medium">{name}</span>
              </label>
            ))}
          </SidePanelGroup>
        </RadioGroup>
      </SidePanelFlyout>
    </>
  );
}
