import {
  SidePanelActions,
  SidePanelGroup,
  SidePanelView,
  Sortable,
  SortableItem,
} from '@tradk/admin-react';
import { Badge, Button as IconButton } from '@tradk/admin-react/primitives';
import { ListTreeIcon, XIcon } from 'lucide-react';

import type { BaseProductOption } from '../product.types.js';
import { moved } from '../../../utils/moved.js';
import {
  type DraftOption,
  newOption,
  newValue,
} from '../utils/productDraft.js';
import { AddLabel } from './AddLabel.js';
import { OptionEditor } from './OptionEditor.js';
import { SharedOption, SharedOptionPicker } from './SharedOptions.js';

interface OptionsViewProps {
  /** Those that any product can have. */
  shared: BaseProductOption[];
  options: DraftOption[];
  onChange(options: DraftOption[]): void;
}

/**
 * In the side panel: what a new product's variants differ by. Shared options are picked, custom ones are made here. The
 * variants' titles and the matrix have them in this order.
 */
export function OptionsView({ shared, options, onChange }: OptionsViewProps) {
  const hasOptions = options.length > 0;

  const add = (added: DraftOption[]) => onChange([...options, ...added]);
  const replace = (option: DraftOption) =>
    onChange(options.map((other) => (other.id === option.id ? option : other)));
  const remove = (option: DraftOption) =>
    onChange(options.filter(({ id }) => id !== option.id));

  return (
    <SidePanelView title="Options" icon={<ListTreeIcon />}>
      {!hasOptions && (
        <p className="px-1 text-xs text-muted-foreground">
          Without options, the product has one variant. Add options if it comes
          in several, e.g. in sizes.
        </p>
      )}

      <SidePanelGroup>
        <Sortable
          count={options.length}
          onMove={(from, to) => onChange(moved(options, from, to))}
        >
          {options.map((option, i) => (
            <SortableItem key={option.id} index={i} label={option.name}>
              <OptionRow
                option={option}
                options={options}
                onChange={replace}
                onRemove={() => remove(option)}
              />
            </SortableItem>
          ))}
        </Sortable>

        <SidePanelActions stacked={!hasOptions}>
          <SharedOptionPicker
            shared={shared}
            options={options}
            button={<AddLabel type="Shared" short={hasOptions} />}
            onPick={add}
          />
          <OptionEditor
            title="New custom option"
            button={<AddLabel type="Custom" short={hasOptions} />}
            start={() => ({ ...newOption(), values: [newValue()] })}
            options={options}
            onConfirm={(option) => add([option])}
          />
        </SidePanelActions>
      </SidePanelGroup>
    </SidePanelView>
  );
}

interface OptionRowProps {
  option: DraftOption;
  /** All that the product has. */
  options: DraftOption[];
  onChange(option: DraftOption): void;
  onRemove(): void;
}

function OptionRow({ option, options, onChange, onRemove }: OptionRowProps) {
  const isShared = option.sharedId !== undefined;
  const aside = (
    <div className="flex items-center gap-1">
      <TypeBadge shared={isShared} />
      <RemoveButton name={option.name} onPress={onRemove} />
    </div>
  );

  if (isShared) {
    return (
      <SharedOption
        option={option}
        options={options}
        aside={aside}
        onCustomize={onChange}
      />
    );
  }

  return (
    <OptionEditor
      title={option.name}
      aside={aside}
      start={() => option}
      options={options}
      onConfirm={onChange}
    />
  );
}

function TypeBadge({ shared }: { shared: boolean }) {
  return shared ? (
    <Badge variant="outline">Shared</Badge>
  ) : (
    <Badge
      variant="outline"
      className="border-primary bg-primary/20 text-foreground"
    >
      Custom
    </Badge>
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
