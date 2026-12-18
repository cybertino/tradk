import { Link } from '@tradk/admin-react';
import { Card } from '@tradk/admin-react/primitives';

import { Section } from '../../../components/Section.js';
import type { BaseOrder } from '../order.types.js';
import { customerOf } from '../utils/orderTexts.js';

/** Who ordered, and where it goes: as it was given with the order. */
export function OrderCustomer({ order }: { order: BaseOrder }) {
  const { customerId, email, phone, note } = order;
  const address = addressLines(order);

  return (
    <Section title="Customer">
      <Card className="p-4">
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
          <div key={line} className="text-muted-foreground">
            {line}
          </div>
        ))}

        {note && <p className="mt-3">Note: {note}</p>}
      </Card>
    </Section>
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
