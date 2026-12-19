import {
  SidePanelActions,
  SidePanelGroup,
  SidePanelView,
} from '@tradk/admin-react';
import { Button as IconButton } from '@tradk/admin-react/primitives';
import { ListTreeIcon, PlusIcon, XIcon } from 'lucide-react';

import type { BaseProductOption } from '../product.types.js';
import {
  type DraftOption,
  newOption,
  newValue,
} from '../utils/productDraft.js';
import { OptionEditor } from './OptionEditor.js';
import { SharedOption, SharedOptionPicker } from './SharedOptions.js';

interface OptionsViewProps {
  /** Those that any product can have. */
  shared: BaseProductOption[];
  options: DraftOption[];
  onChange(options: DraftOption[]): void;
}

/** In the side panel: what a new product's variants differ by. Shared options are picked, its own are made here. */
export function OptionsView({ shared, options, onChange }: OptionsViewProps) {
  const picked = options.filter(({ sharedId }) => sharedId !== undefined);
  const own = options.filter(({ sharedId }) => sharedId === undefined);

  const add = (added: DraftOption[]) => onChange([...options, ...added]);
  const replace = (option: DraftOption) =>
    onChange(options.map((other) => (other.id === option.id ? option : other)));
  const removeButton = (option: DraftOption) => (
    <RemoveButton
      name={option.name}
      onPress={() => onChange(options.filter(({ id }) => id !== option.id))}
    />
  );

  return (
    <SidePanelView title="Options" icon={<ListTreeIcon />}>
      {options.length === 0 && (
        <p className="px-1 text-xs text-muted-foreground">
          Without options, the product has one variant. Add options if it comes
          in several, e.g. in sizes.
        </p>
      )}

      <SidePanelGroup title="Shared options">
        {picked.map((option) => (
          <SharedOption
            key={option.id}
            option={option}
            options={options}
            aside={removeButton(option)}
            onCustomize={replace}
          />
        ))}

        <SidePanelActions>
          <SharedOptionPicker shared={shared} options={options} onPick={add} />
        </SidePanelActions>
      </SidePanelGroup>

      <SidePanelGroup title="Custom options">
        {own.map((option) => (
          <OptionEditor
            key={option.id}
            title={option.name}
            aside={removeButton(option)}
            start={() => option}
            options={options}
            onConfirm={replace}
          />
        ))}

        <SidePanelActions>
          <OptionEditor
            title="New custom option"
            button={
              <>
                <PlusIcon />
                Add custom option
              </>
            }
            start={() => ({ ...newOption(), values: [newValue()] })}
            options={options}
            onConfirm={(option) => add([option])}
          />
        </SidePanelActions>
      </SidePanelGroup>
    </SidePanelView>
  );
}

function RemoveButton({ name, onPress }: { name: string; onPress(): void }) {
  return (
    <IconButton
      type="button"
      variant="ghost"
      size="icon"
      aria-label={`Remove option ${name}`}
      onClick={onPress}
    >
      <XIcon />
    </IconButton>
  );
}
