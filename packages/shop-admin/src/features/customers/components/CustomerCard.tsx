import { Link } from '@tradk/admin-react';

import type { BaseCustomer } from '../customer.types.js';

export function DefaultCustomerCard({ customer }: { customer: BaseCustomer }) {
  return (
    <div className="tradk-card">
      <div>
        <Link to={`/customers/${customer.id}`}>
          {customer.name ?? customer.email ?? 'No name'}
        </Link>
        <small>{customer.email}</small>
      </div>
    </div>
  );
}
