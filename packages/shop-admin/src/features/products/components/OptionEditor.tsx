import {
  Button,
  ErrorMessage,
  SidePanelActions,
  SidePanelGroup,
  SidePanelSubView,
  type SidePanelSubViewProps,
  Sortable,
  SortableItem,
  TextInput,
} from '@tradk/admin-react';
import { Button as IconButton, cn, Input } from '@tradk/admin-react/primitives';
import { PlusIcon, XIcon } from 'lucide-react';
import { type KeyboardEvent, useState } from 'react';

import { useFirstInputFocus } from '../../../hooks/useFirstInputFocus.js';
import {
  type DraftOption,
  type DraftValue,
  moved,
  newValue,
  problemOf,
  tidied,
} from '../utils/productDraft.js';

interface OptionEditorProps extends Pick<
  SidePanelSubViewProps,
  'title' | 'summary' | 'aside' | 'button'
> {
  /** What to edit, each time it's opened. */
  start(): DraftOption;
  /** All that the product has. */
  options: DraftOption[];
  onConfirm(option: DraftOption): void;
}

/** A row or button that opens an option to be changed. Nothing is changed until it's confirmed, and going back forgets it. */
export function OptionEditor({
  start,
  options,
  onConfirm,
  ...trigger
}: OptionEditorProps) {
  const [open, setOpen] = useState(false);
  const [option, setOption] = useState(start);
  const [tried, setTried] = useState(false);
  const problem = problemOf(tidied(option), options);

  function handleOpenChange(next: boolean): void {
    if (next) {
      setOption(start());
      setTried(false);
    }

    setOpen(next);
  }

  function confirm(): void {
    if (problem) {
      setTried(true);
      return;
    }

    setOpen(false);
    onConfirm(tidied(option));
  }

  return (
    <SidePanelSubView
      {...trigger}
      open={open}
      onOpenChange={handleOpenChange}
      footer={
        <Button intent="primary" onPress={confirm}>
          Confirm
        </Button>
      }
    >
      <OptionFields option={option} onChange={setOption} />
      {tried && problem && <ErrorMessage message={problem} />}
    </SidePanelSubView>
  );
}

interface OptionFieldsProps {
  option: DraftOption;
  onChange(option: DraftOption): void;
}

function OptionFields({ option, onChange }: OptionFieldsProps) {
  const { name, values } = option;
  const [addedId, setAddedId] = useState<string>();
  const element = useFirstInputFocus(name === '');

  const setValues = (next: DraftValue[]) =>
    onChange({ ...option, values: next });

  /** Those that were typed as "S, M, L" get a row each. */
  function addValue(): void {
    const added = newValue();

    setValues([...tidied(option).values, added]);
    setAddedId(added.id);
  }

  return (
    <div ref={element} className="grid gap-6">
      <SidePanelGroup>
        <TextInput
          label="Name"
          placeholder="e.g. Size"
          value={name}
          onChange={(to) => onChange({ ...option, name: to })}
        />
      </SidePanelGroup>

      <SidePanelGroup title="Option values">
        <Sortable
          count={values.length}
          onMove={(from, to) => setValues(moved(values, from, to))}
        >
          {values.map((value, i) => (
            <SortableItem
              key={value.id}
              index={i}
              label={value.name || `value ${i + 1}`}
            >
              <ValueRow
                label={`Value ${i + 1}`}
                value={value}
                added={value.id === addedId}
                indented={values.length === 1}
                onChange={(to) =>
                  setValues(
                    values.map((other) =>
                      other.id === value.id ? { ...other, name: to } : other,
                    ),
                  )
                }
                onEnter={addValue}
                onRemove={() =>
                  setValues(values.filter(({ id }) => id !== value.id))
                }
              />
            </SortableItem>
          ))}
        </Sortable>

        <SidePanelActions>
          <Button onPress={addValue}>
            <PlusIcon />
            Add value
          </Button>
        </SidePanelActions>
      </SidePanelGroup>
    </div>
  );
}

interface ValueRowProps {
  label: string;
  value: DraftValue;
  /** Whether it was just added, to be typed in. */
  added: boolean;
  /** Without a handle before it. */
  indented: boolean;
  onChange(name: string): void;
  onEnter(): void;
  onRemove(): void;
}

function ValueRow({
  label,
  value,
  added,
  indented,
  onChange,
  onEnter,
  onRemove,
}: ValueRowProps) {
  function handleKey(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      onEnter();
    }
  }

  return (
    <div
      className={cn(
        'flex items-center gap-1 py-1 pr-1.5',
        indented ? 'pl-4' : 'pl-1.5',
      )}
    >
      <Input
        aria-label={label}
        placeholder="e.g. S"
        autoFocus={added}
        value={value.name}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKey}
      />
      <IconButton
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Remove ${value.name || label}`}
        onClick={onRemove}
      >
        <XIcon />
      </IconButton>
    </div>
  );
}
