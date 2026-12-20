import { Sortable, SortableItem, TextInput } from '@tradk/admin-react';
import { Card } from '@tradk/admin-react/primitives';
import { type ReactNode, useState } from 'react';

import { AddRow } from '../../../components/AddRow.js';
import { GeneratedInput } from '../../../components/GeneratedInput.js';
import { PageForm } from '../../../components/PageForm.js';
import { PageFrame } from '../../../components/PageFrame.js';
import { ValueRow } from '../../../components/ValueRow.js';
import { moved } from '../../../utils/moved.js';
import {
  codeOf,
  type DraftFacetValue,
  type FacetDraft,
  newFacetValue,
  problemOf,
  tidied,
} from '../utils/facetDraft.js';

interface FacetFormProps {
  draft: FacetDraft;
  onChange(draft: FacetDraft): void;
  submit: string;
  running: boolean;
  changed?: boolean;
  errors: { fields: Record<string, string>; form?: string };
  /** The facet as it was typed, tidied. Not called while something is wrong with it. */
  onSubmit(draft: FacetDraft): void;
  onDiscard?(): void;
  /** Under the values, e.g. what saving does. */
  children?: ReactNode;
}

/** A facet with its values below it, which are saved together. */
export function FacetForm({
  draft,
  onChange,
  submit,
  running,
  changed,
  errors,
  onSubmit,
  onDiscard,
  children,
}: FacetFormProps) {
  const [tried, setTried] = useState(false);
  const problem = problemOf(tidied(draft));

  function handleSubmit(): void {
    if (problem) {
      setTried(true);
    } else {
      setTried(false);
      onSubmit(tidied(draft));
    }
  }

  return (
    <PageFrame>
      <PageForm
        submit={submit}
        disabled={running || draft.name.trim() === ''}
        changed={changed}
        error={(tried ? problem : undefined) ?? errors.form}
        onSubmit={handleSubmit}
        onDiscard={onDiscard}
      >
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
      </PageForm>

      <div className="min-w-0">
        <FacetValues
          values={draft.values}
          onChange={(values) => onChange({ ...draft, values })}
        />

        {children}
      </div>
    </PageFrame>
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
    <Card className="divide-y overflow-hidden p-0">
      <h2 className="flex min-h-13 items-center px-4 text-sm font-semibold">
        Values
      </h2>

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
    </Card>
  );
}

function ProductCount({ count }: { count: number }) {
  return count > 0 ? (
    <span className="shrink-0 px-2 text-xs whitespace-nowrap text-muted-foreground">
      {productsText(count)}
    </span>
  ) : null;
}

export function productsText(count: number): string {
  return count === 1 ? '1 product' : `${count} products`;
}
