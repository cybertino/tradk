import { ErrorMessage } from '@tradk/admin-react';
import { Input } from '@tradk/admin-react/primitives';
import { type KeyboardEvent, useState } from 'react';

import { AddRow } from '../../../components/AddRow.js';
import type { BaseListedFacet } from '../../facets/facet.types.js';
import { type FacetChoice, typedChoices } from '../utils/facetChoices.js';

interface NewFacetValueProps {
  facet: BaseListedFacet;
  onAdd(choices: FacetChoice[]): void;
}

/** The last row of a facet's values: a button that turns into an input. What's typed isn't lost by going elsewhere. */
export function NewFacetValue({ facet, onAdd }: NewFacetValueProps) {
  const [typing, setTyping] = useState(false);
  const [name, setName] = useState('');
  const [refused, setRefused] = useState(false);

  if (!typing) {
    return <AddRow onPress={() => setTyping(true)}>Add value</AddRow>;
  }

  /** Whether the input is empty now. */
  function add(): boolean {
    const choices = typedChoices(facet, name);

    setRefused(!choices);

    if (!choices) {
      return false;
    }

    setName('');
    onAdd(choices);

    return true;
  }

  function handleKey(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      add();
    }
  }

  return (
    <div className="grid min-h-11 content-center gap-2 py-1! pr-4! pl-10.5!">
      <Input
        aria-label="New value"
        placeholder="e.g. Cotton"
        autoFocus
        aria-invalid={refused}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={handleKey}
        onBlur={() => add() && setTyping(false)}
      />
      {refused && (
        <ErrorMessage message="It needs a name with letters or numbers." />
      )}
    </div>
  );
}
