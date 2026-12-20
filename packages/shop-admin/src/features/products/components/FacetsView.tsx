import {
  ErrorMessage,
  SidePanelGroup,
  SidePanelSubView,
  SidePanelView,
  useSource,
} from '@tradk/admin-react';
import { Checkbox } from '@tradk/admin-react/primitives';
import { TagsIcon } from 'lucide-react';

import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseListedFacet } from '../../facets/facet.types.js';
import {
  type FacetChoice,
  facetOptionsOf,
  isSame,
  withChoices,
  withoutChoice,
} from '../utils/facetChoices.js';
import { NewFacetValue } from './NewFacetValue.js';

interface FacetsViewProps {
  route: ShopAdminRoutes['listFacets'];
  /** Of all facets. */
  choices: FacetChoice[];
  onChange(choices: FacetChoice[]): void;
}

/** In the side panel: what describes a product in the catalog's filters. Each facet opens its values. */
export function FacetsView({ route, choices, onChange }: FacetsViewProps) {
  const { data, error } = useSource(route, {});

  return (
    <SidePanelView title="Facets" icon={<TagsIcon />}>
      {error && <ErrorMessage message={error.message} />}

      {data?.facets.length === 0 && (
        <p className="px-1 text-xs text-muted-foreground">
          There are no facets yet. They're added in the catalog, under Facets.
        </p>
      )}

      <SidePanelGroup>
        {data?.facets.map((facet) => (
          <FacetRow
            key={facet.id}
            facet={facet}
            choices={choices}
            onChange={onChange}
          />
        ))}
      </SidePanelGroup>
    </SidePanelView>
  );
}

interface FacetRowProps {
  facet: BaseListedFacet;
  choices: FacetChoice[];
  onChange(choices: FacetChoice[]): void;
}

function FacetRow({ facet, choices, onChange }: FacetRowProps) {
  const options = facetOptionsOf(facet, choices).map((option) => ({
    ...option,
    chosen: choices.some((other) => isSame(other, option.choice)),
  }));
  const chosen = options.filter((option) => option.chosen);

  return (
    <SidePanelSubView
      title={facet.name}
      summary={chosen.map(({ name }) => name).join(', ')}
    >
      <SidePanelGroup title="Values">
        {options.map(({ choice, name, chosen: checked }) => (
          <ValueChoice
            key={'id' in choice ? choice.id : `new-${choice.code}`}
            name={name}
            checked={checked}
            onChange={(next) =>
              onChange(
                next
                  ? withChoices(choices, [choice])
                  : withoutChoice(choices, choice),
              )
            }
          />
        ))}

        <NewFacetValue
          facet={facet}
          onAdd={(added) => onChange(withChoices(choices, added))}
        />
      </SidePanelGroup>
    </SidePanelSubView>
  );
}

interface ValueChoiceProps {
  name: string;
  checked: boolean;
  onChange(checked: boolean): void;
}

function ValueChoice({ name, checked, onChange }: ValueChoiceProps) {
  return (
    <label className="flex cursor-pointer items-center gap-3 hover:bg-foreground/4">
      <Checkbox
        aria-label={name}
        checked={checked}
        onCheckedChange={onChange}
      />
      <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
    </label>
  );
}
