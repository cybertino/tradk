import { Link } from '@tradk/admin-react';

import type { BaseOrder } from '../order.types.js';
import { customerOf } from '../utils/orderTexts.js';

/** Who ordered, and where it goes: as it was given with the order. */
export function OrderCustomer({ order }: { order: BaseOrder }) {
  const { customerId, email, phone, note } = order;
  const address = addressLines(order);

  return (
    <section className="tradk-section">
      <h2>Customer</h2>

      <div className="tradk-panel">
        <div>
          {customerId ? (
            <Link to={`/customers/${customerId}`}>{customerOf(order)}</Link>
          ) : (
            customerOf(order)
          )}
        </div>
        {email && <div>{email}</div>}
        {phone && <div>{phone}</div>}

        {address.map((line) => (
          <div key={line} className="tradk-muted">
            {line}
          </div>
        ))}

        {note && <p>Note: {note}</p>}
      </div>
    </section>
  );
}

function addressLines({
  address,
  postalCode,
  city,
  region,
  country,
}: BaseOrder): string[] {
  const town = [postalCode, city].filter(Boolean).join(' ');
  const place = [town, region, country].filter(Boolean).join(', ');

  return [address ?? '', place].filter((line) => line !== '');
}
