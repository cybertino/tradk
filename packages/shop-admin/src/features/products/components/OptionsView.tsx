import {
  Button,
  Select,
  SidePanelActions,
  SidePanelGroup,
  SidePanelSubView,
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

import { useFirstInputFocus } from '../../../hooks/useFirstInputFocus.js';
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
  const [openId, setOpenId] = useState<string>();
  const add = (option: DraftOption) => onChange([...options, option]);
  const replace = (option: DraftOption) =>
    onChange(options.map((other) => (other.id === option.id ? option : other)));
  const remove = (option: DraftOption) =>
    onChange(options.filter(({ id }) => id !== option.id));

  function create(): void {
    const option = newOption();

    add(option);
    setOpenId(option.id);
  }

  return (
    <SidePanelView
      title="Options"
      icon={<ListTreeIcon />}
      footer={
        <Button intent="primary" onPress={create}>
          <PlusIcon />
          New option
        </Button>
      }
    >
      {options.length === 0 && (
        <p className="px-1 text-sm text-muted-foreground">
          Without options, the product has one variant. Add options if it comes
          in several, e.g. in sizes.
        </p>
      )}

      {options.length > 0 && (
        <SidePanelGroup title="Variants differ by">
          {options.map((option) => (
            <OptionSubView
              key={option.id}
              option={option}
              problem={problemOf(option, options)}
              open={option.id === openId}
              onOpenChange={(open) => setOpenId(open ? option.id : undefined)}
              onChange={replace}
              onRemove={() => remove(option)}
            />
          ))}
        </SidePanelGroup>
      )}

      <AddSharedOption shared={shared} options={options} onAdd={add} />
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

interface OptionSubViewProps extends OptionProps {
  open: boolean;
  onOpenChange(open: boolean): void;
}

/** A row with the option's values, which opens the option. */
function OptionSubView({ open, onOpenChange, ...props }: OptionSubViewProps) {
  const { option, problem } = props;
  const isShared = option.sharedId !== undefined;
  const values = option.values.map(({ name }) => name).join(', ');

  return (
    <SidePanelSubView
      title={option.name || 'New option'}
      summary={problem ?? (isShared ? `Shared: ${values}` : values)}
      open={open}
      onOpenChange={onOpenChange}
    >
      {isShared ? <SharedOption {...props} /> : <OwnOption {...props} />}
    </SidePanelSubView>
  );
}

function SharedOption({ option, problem, onChange, onRemove }: OptionProps) {
  return (
    <SidePanelGroup title="Values">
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

  // A new one is opened to be named
  const isNew = name === '' && values.length === 0;
  const element = useFirstInputFocus(isNew);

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
    <div ref={element}>
      <SidePanelGroup title="Name and values">
        <TextInput
          label="Option name"
          placeholder="e.g. Size"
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
    </div>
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

interface AddSharedOptionProps {
  shared: BaseProductOption[];
  options: DraftOption[];
  onAdd(option: DraftOption): void;
}

/** Nothing if there's none left that the product doesn't have. */
function AddSharedOption({ shared, options, onAdd }: AddSharedOptionProps) {
  const codes = options.map(codeOf);
  const free = shared.filter(
    ({ code, values }) => values.length > 0 && !codes.includes(code),
  );

  if (free.length === 0) {
    return null;
  }

  return (
    <SidePanelGroup title="Add">
      <Select
        label="Shared option"
        value=""
        options={free.map(({ id, name }) => ({ value: id, label: name }))}
        onChange={(id) =>
          onAdd(sharedOption(free.find((option) => option.id === id)!))
        }
      />
    </SidePanelGroup>
  );
}
