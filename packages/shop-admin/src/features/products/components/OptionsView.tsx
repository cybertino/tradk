import {
  Button,
  Select,
  SidePanelActions,
  SidePanelGroup,
  SidePanelView,
  TextInput,
} from '@tradk/admin-react';
import {
  Badge,
  Button as IconButton,
  cn,
  Input,
} from '@tradk/admin-react/primitives';
import {
  ListTreeIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import { type KeyboardEvent, useState } from 'react';

import type { BaseProductOption } from '../product.types.js';
import {
  codeOf,
  type DraftOption,
  newOption,
  ownCopy,
  problemOf,
  sharedOption,
  withValues,
} from '../utils/productDraft.js';

interface OptionsViewProps {
  /** Those that any product can have. */
  shared: BaseProductOption[];
  options: DraftOption[];
  onChange(options: DraftOption[]): void;
}

/** In the side panel: what a new product's variants differ by. Its own options are made here, shared ones are picked. */
export function OptionsView({ shared, options, onChange }: OptionsViewProps) {
  const replace = (option: DraftOption) =>
    onChange(options.map((other) => (other.id === option.id ? option : other)));
  const remove = (option: DraftOption) =>
    onChange(options.filter(({ id }) => id !== option.id));

  return (
    <SidePanelView title="Options" icon={<ListTreeIcon />}>
      {options.map((option) => {
        const props = {
          option,
          problem: problemOf(option, options),
          onChange: replace,
          onRemove: () => remove(option),
        };

        return option.sharedId === undefined ? (
          <OwnOption key={option.id} {...props} />
        ) : (
          <SharedOption key={option.id} {...props} />
        );
      })}

      <AddOption
        shared={shared}
        options={options}
        onAdd={(option) => onChange([...options, option])}
      />
    </SidePanelView>
  );
}

/** An input, and a button at the right edge. */
const VALUE_ROW =
  'flex items-center gap-1 py-1 pr-1.5! pl-4 focus-within:bg-foreground/4';

interface OptionProps {
  option: DraftOption;
  problem: string | undefined;
  onChange(option: DraftOption): void;
  onRemove(): void;
}

function SharedOption({ option, problem, onChange, onRemove }: OptionProps) {
  return (
    <SidePanelGroup title={option.name}>
      <div className="flex items-start justify-between gap-3">
        <p className="wrap-anywhere">
          {option.values.map(({ name }) => name).join(', ')}
        </p>
        <Badge variant="outline">Shared</Badge>
      </div>

      <Problem message={problem} />

      <SidePanelActions>
        <Button intent="primary" onPress={() => onChange(ownCopy(option))}>
          <PencilIcon />
          Customize
        </Button>
        <Button onPress={onRemove}>
          <Trash2Icon />
          Remove
        </Button>
      </SidePanelActions>
    </SidePanelGroup>
  );
}

function OwnOption({ option, problem, onChange, onRemove }: OptionProps) {
  const { name, values } = option;
  const title = name || 'New option';

  const rename = (id: string, to: string) =>
    onChange({
      ...option,
      values: values.map((value) =>
        value.id === id ? { ...value, name: to } : value,
      ),
    });
  const removeValue = (id: string) =>
    onChange({ ...option, values: values.filter((value) => value.id !== id) });

  return (
    <SidePanelGroup title={title}>
      <TextInput
        label="Option name"
        value={name}
        onChange={(to) => onChange({ ...option, name: to })}
      />

      <ul
        aria-label={`Values of ${title}`}
        className="divide-y p-0! empty:hidden"
      >
        {values.map((value, i) => (
          <li key={value.id} className={VALUE_ROW}>
            <Input
              aria-label={`${title}, value ${i + 1}`}
              value={value.name}
              onChange={(event) => rename(value.id, event.target.value)}
            />
            <IconButton
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove ${value.name}`}
              onClick={() => removeValue(value.id)}
            >
              <XIcon />
            </IconButton>
          </li>
        ))}
      </ul>

      <NewValue
        label={`Add a value to ${title}`}
        onAdd={(text) => onChange(withValues(option, text))}
      />
      <Problem message={problem} />

      <SidePanelActions>
        <Button onPress={onRemove}>
          <Trash2Icon />
          Remove option
        </Button>
      </SidePanelActions>
    </SidePanelGroup>
  );
}

/** Adds what's typed on Enter, or with the button. It's not a form, as the page's has it inside. */
function NewValue({
  label,
  onAdd,
}: {
  label: string;
  onAdd(text: string): void;
}) {
  const [text, setText] = useState('');

  function add(): void {
    onAdd(text);
    setText('');
  }

  function handleKey(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      add();
    }
  }

  return (
    <div className={cn(VALUE_ROW, 'py-1!')}>
      <Input
        aria-label={label}
        placeholder="S, M, L"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKey}
      />
      <IconButton
        type="button"
        variant="ghost"
        size="icon"
        aria-label={label.replace('Add', 'Add the typed')}
        onClick={add}
      >
        <PlusIcon />
      </IconButton>
    </div>
  );
}

function Problem({ message }: { message: string | undefined }) {
  return message && <p className="text-sm text-muted-foreground">{message}</p>;
}

interface AddOptionProps {
  shared: BaseProductOption[];
  options: DraftOption[];
  onAdd(option: DraftOption): void;
}

function AddOption({ shared, options, onAdd }: AddOptionProps) {
  const codes = options.map(codeOf);
  const free = shared.filter(
    ({ code, values }) => values.length > 0 && !codes.includes(code),
  );

  return (
    <SidePanelGroup title="Add">
      <SidePanelActions>
        <Button intent="primary" onPress={() => onAdd(newOption())}>
          <PlusIcon />
          New option
        </Button>
      </SidePanelActions>

      {free.length > 0 && (
        <Select
          label="Or a shared one"
          value=""
          options={free.map(({ id, name }) => ({ value: id, label: name }))}
          onChange={(id) =>
            onAdd(sharedOption(free.find((option) => option.id === id)!))
          }
        />
      )}
    </SidePanelGroup>
  );
}
