import {
  SidePanelFilters,
  SidePanelGroup,
  Switch,
  TextInput,
} from '@tradk/admin-react';

import { filterCount } from '../../../utils/listFilter.js';
import { type FacetFilter, NO_FILTER } from '../utils/facetFilter.js';

interface FacetFiltersProps {
  filter: FacetFilter;
  /** How many facets it shows, and how many there are. */
  shown: number;
  total: number;
  /** Whether a facet is open. */
  covered: boolean;
  onChange(filter: FacetFilter): void;
}

/** Next to the list while no facet is open. */
export function FacetFilters({
  filter,
  shown,
  total,
  covered,
  onChange,
}: FacetFiltersProps) {
  const count = filterCount(filter);

  return (
    <SidePanelFilters
      count={count}
      covered={covered}
      onClear={() => onChange(NO_FILTER)}
    >
      <SidePanelGroup>
        <TextInput
          label="Search"
          type="search"
          placeholder="A facet or its value"
          value={filter.search}
          onChange={(search) => onChange({ ...filter, search })}
        />
        <Switch
          label="Unused"
          checked={filter.unused}
          onChange={(unused) => onChange({ ...filter, unused })}
        />
      </SidePanelGroup>

      {count > 0 && (
        <p role="status" className="px-1 text-xs text-muted-foreground">
          {shown} of {total} shown. Clear the filters to change the order.
        </p>
      )}
    </SidePanelFilters>
  );
}
