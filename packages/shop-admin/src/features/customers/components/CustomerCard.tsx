import { Link } from '@tradk/admin-react';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@tradk/admin-react/primitives';

import type { BaseCustomer } from '../customer.types.js';

export function DefaultCustomerCard({ customer }: { customer: BaseCustomer }) {
  return (
    <Item variant="outline">
      <ItemContent>
        <ItemTitle>
          <Link to={`/customers/${customer.id}`}>
            {customer.name ?? customer.email ?? 'No name'}
          </Link>
        </ItemTitle>
        <ItemDescription>{customer.email}</ItemDescription>
      </ItemContent>
    </Item>
  );
}
