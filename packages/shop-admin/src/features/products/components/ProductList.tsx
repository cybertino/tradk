import {
  PageActions,
  PageTitle,
  SidePanelFilters,
  SidePanelGroup,
  Switch,
  useAdmin,
} from '@tradk/admin-react';
import type { ReactNode } from 'react';

import { AddButton } from '../../../components/AddButton.js';
import { ListResults } from '../../../components/ListResults.js';
import { SearchInput } from '../../../components/SearchInput.js';
import type { ShopAdminRoutes } from '../../../routes.js';
import { filterCount, pathWith } from '../../../utils/listFilter.js';
import { NO_FILTER, type ProductFilter } from '../utils/productFilter.js';
import { FacetValueFilters } from './FacetValueFilters.js';

interface ProductListProps {
  path: string;
  facetsRoute: ShopAdminRoutes['listFacets'];
  filter: ProductFilter;
  page: number;
  hasMore: boolean;
  /** A card for each product. */
  children: ReactNode[];
}

/** The products, with the filters next to them. */
export function ProductList({
  path,
  facetsRoute,
  filter,
  page,
  hasMore,
  children,
}: ProductListProps) {
  const { navigate } = useAdmin();

  return (
    <>
      <PageTitle>Products</PageTitle>

      <ProductFilters
        filter={filter}
        facetsRoute={facetsRoute}
        onChange={(next) => navigate(pathWith(path, next), { replace: true })}
      />

      <PageActions>
        <AddButton path={`${path}/new`}>Add product</AddButton>
      </PageActions>

      <ListResults
        page={page}
        hasMore={hasMore}
        emptyText={
          filterCount(filter) > 0 ? 'No product matches.' : 'No products yet.'
        }
        onPageChange={(number) => navigate(pathWith(path, filter, number))}
      >
        {children}
      </ListResults>
    </>
  );
}

interface ProductFiltersProps {
  filter: ProductFilter;
  facetsRoute: ShopAdminRoutes['listFacets'];
  onChange(filter: ProductFilter): void;
}

function ProductFilters({
  filter,
  facetsRoute,
  onChange,
}: ProductFiltersProps) {
  return (
    <SidePanelFilters
      count={filterCount(filter)}
      onClear={() => onChange(NO_FILTER)}
    >
      <SidePanelGroup>
        <SearchInput
          value={filter.search}
          placeholder="Name, slug or SKU"
          onSearch={(search) => onChange({ ...filter, search })}
        />
        <Switch
          label="Disabled"
          checked={filter.disabled}
          onChange={(disabled) => onChange({ ...filter, disabled })}
        />
        <Switch
          label="Sold out"
          checked={filter.soldOut}
          onChange={(soldOut) => onChange({ ...filter, soldOut })}
        />
      </SidePanelGroup>

      <FacetValueFilters
        route={facetsRoute}
        value={filter.facets}
        onChange={(facets) => onChange({ ...filter, facets })}
      />
    </SidePanelFilters>
  );
}
