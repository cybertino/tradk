import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';

import { RowLink } from '../../../components/RowLink.js';
import type { BaseCustomer } from '../customer.types.js';

export function DefaultCustomerCard({ customer }: { customer: BaseCustomer }) {
  return (
    <Item className="relative">
      <ItemContent>
        <ItemTitle>
          <RowLink to={`/customers/${customer.id}`}>
            {customer.name ?? customer.email ?? 'No name'}
          </RowLink>
        </ItemTitle>
        <ItemDescription>{customer.email}</ItemDescription>
      </ItemContent>
    </Item>
  );
}
