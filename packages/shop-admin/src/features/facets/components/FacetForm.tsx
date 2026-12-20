import {
  Button,
  ErrorMessage,
  SidePanelFooter,
  SidePanelGroup,
  Sortable,
  SortableItem,
  TextInput,
  useUnsavedChanges,
} from '@tradk/admin-react';
import { type FormEvent, type ReactNode, useId, useState } from 'react';

import { AddRow } from '../../../components/AddRow.js';
import { GeneratedInput } from '../../../components/GeneratedInput.js';
import { ValueRow } from '../../../components/ValueRow.js';
import { useFirstInputFocus } from '../../../hooks/useFirstInputFocus.js';
import { moved } from '../../../utils/moved.js';
import {
  codeOf,
  type DraftFacetValue,
  type FacetDraft,
  newFacetValue,
  problemOf,
  productsText,
  tidied,
} from '../utils/facetDraft.js';

interface FacetFormProps {
  draft: FacetDraft;
  onChange(draft: FacetDraft): void;
  submit: string;
  disabled: boolean;
  /** Whether closing it would lose something. */
  unsaved: boolean;
  errors: { fields: Record<string, string>; form?: string };
  /** The facet as it was typed, tidied. Not called while something is wrong with it. */
  onSubmit(draft: FacetDraft): void;
  /** Under the values, e.g. what saving does. */
  children?: ReactNode;
}

/** In the side panel: a facet with its values, which are saved together. */
export function FacetForm({
  draft,
  onChange,
  submit,
  disabled,
  unsaved,
  errors,
  onSubmit,
  children,
}: FacetFormProps) {
  const id = useId();
  const [tried, setTried] = useState(false);
  const problem = problemOf(tidied(draft));
  const error = (tried ? problem : undefined) ?? errors.form;

  // A new one, also when the panel was open already
  const fields = useFirstInputFocus(draft.name === '');

  useUnsavedChanges(unsaved);

  function handleSubmit(event: FormEvent): void {
    event.preventDefault();

    if (problem) {
      setTried(true);
    } else {
      setTried(false);
      onSubmit(tidied(draft));
    }
  }

  return (
    <>
      <form id={id} onSubmit={handleSubmit}>
        <div ref={fields}>
          <SidePanelGroup>
            <TextInput
              label="Name"
              placeholder="e.g. Material"
              value={draft.name}
              error={errors.fields.name}
              onChange={(name) => onChange({ ...draft, name })}
            />
            <GeneratedInput
              label="Code"
              value={codeOf(draft)}
              error={errors.fields.code}
              onChange={(code) => onChange({ ...draft, code })}
              onRegenerate={() => onChange({ ...draft, code: undefined })}
            />
          </SidePanelGroup>
        </div>
      </form>

      <FacetValues
        values={draft.values}
        onChange={(values) => onChange({ ...draft, values })}
      />

      {children}

      {error && <ErrorMessage message={error} />}

      <SidePanelFooter>
        <Button
          intent="primary"
          submit
          form={id}
          disabled={disabled || draft.name.trim() === ''}
        >
          {submit}
        </Button>
      </SidePanelFooter>
    </>
  );
}

interface FacetValuesProps {
  values: DraftFacetValue[];
  onChange(values: DraftFacetValue[]): void;
}

function FacetValues({ values, onChange }: FacetValuesProps) {
  const [addedKey, setAddedKey] = useState<string>();

  function add(): void {
    const added = newFacetValue();

    // Those that were typed as "Cotton, Wool" get a row each
    onChange([...tidied({ name: '', values }).values, added]);
    setAddedKey(added.key);
  }

  const rename = (key: string, name: string) =>
    onChange(
      values.map((value) => (value.key === key ? { ...value, name } : value)),
    );

  return (
    <SidePanelGroup title="Values">
      <Sortable
        count={values.length}
        onMove={(from, to) => onChange(moved(values, from, to))}
      >
        {values.map((value, i) => (
          <SortableItem
            key={value.key}
            index={i}
            label={value.name || `value ${i + 1}`}
          >
            <ValueRow
              label={`Value ${i + 1}`}
              placeholder="e.g. Cotton"
              name={value.name}
              added={value.key === addedKey}
              indented={values.length === 1}
              note={<ProductCount count={value.productCount} />}
              onChange={(name) => rename(value.key, name)}
              onEnter={add}
              onRemove={() =>
                onChange(values.filter(({ key }) => key !== value.key))
              }
            />
          </SortableItem>
        ))}
      </Sortable>

      <AddRow onPress={add}>Add value</AddRow>
    </SidePanelGroup>
  );
}

function ProductCount({ count }: { count: number }) {
  return count > 0 ? (
    <span className="shrink-0 px-2 text-xs whitespace-nowrap text-muted-foreground">
      {productsText(count)}
    </span>
  ) : null;
}
