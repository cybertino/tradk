import {
  Button,
  Select,
  SidePanelGroup,
  SidePanelView,
  TextInput,
} from '@tradk/admin-react';
import {
  Badge,
  Button as IconButton,
  Input,
} from '@tradk/admin-react/primitives';
import { ListTreeIcon, PlusIcon, XIcon } from 'lucide-react';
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

/** The view's title, to open it. */
export const OPTIONS_VIEW = 'Options';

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
    <SidePanelView title={OPTIONS_VIEW} icon={<ListTreeIcon />}>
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

interface OptionProps {
  option: DraftOption;
  problem: string | undefined;
  onChange(option: DraftOption): void;
  onRemove(): void;
}

function SharedOption({ option, problem, onChange, onRemove }: OptionProps) {
  return (
    <SidePanelGroup title={option.name}>
      <Badge variant="outline">Shared</Badge>
      <p className="wrap-anywhere">
        {option.values.map(({ name }) => name).join(', ')}
      </p>
      <Problem message={problem} />

      <div className="flex flex-wrap gap-2">
        <Button onPress={() => onChange(ownCopy(option))}>Customize</Button>
        <Button onPress={onRemove}>Remove</Button>
      </div>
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

      <ul aria-label={`Values of ${title}`} className="space-y-2">
        {values.map((value, i) => (
          <li key={value.id} className="flex gap-1">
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
      <Button onPress={onRemove}>Remove option</Button>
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
    <div className="flex gap-1">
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
      <Button onPress={() => onAdd(newOption())}>New option</Button>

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
