import { Button, Select } from '@tradk/admin-react';
import { useState } from 'react';

import type { DraftOption, ValueIds } from '../utils/productDraft.js';

/** For a row that isn't there, as most combinations aren't sold. */
export function AddRow({
  options,
  onAdd,
  onClose,
}: {
  options: DraftOption[];
  onAdd(row: ValueIds): void;
  onClose(): void;
}) {
  const [chosen, setChosen] = useState<ValueIds>({});
  const row = Object.fromEntries(
    options.map(({ id, values }) => [
      id,
      values.find((value) => value.id === chosen[id])?.id ?? values[0]!.id,
    ]),
  );

  return (
    <fieldset className="flex flex-wrap items-end gap-3">
      <legend className="sr-only">Another row</legend>

      {options.map(({ id, name, values }) => (
        <div key={id} className="w-32">
          <Select
            label={name}
            value={row[id]!}
            options={values.map((value) => ({
              value: value.id,
              label: value.name,
            }))}
            onChange={(valueId) => setChosen({ ...chosen, [id]: valueId })}
          />
        </div>
      ))}

      <Button onPress={() => onAdd(row)}>Add</Button>
      <Button onPress={onClose}>Done</Button>
    </fieldset>
  );
}
