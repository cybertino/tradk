import { Link, SidePanelGroup } from '@tradk/admin-react';

import type { BaseQuote } from '../quote.types.js';
import { customerOf } from '../utils/purchaseTexts.js';

type Purchase = Pick<
  BaseQuote,
  | 'customerId'
  | 'name'
  | 'email'
  | 'phone'
  | 'address'
  | 'postalCode'
  | 'city'
  | 'region'
  | 'country'
  | 'note'
>;

/** Who buys, and where it goes: as it was given with the quote. */
export function Buyer({ purchase }: { purchase: Purchase }) {
  const { customerId, email, phone, note } = purchase;
  const address = addressLines(purchase);

  return (
    <SidePanelGroup title="Customer">
      <div className="wrap-anywhere">
        <div>
          {customerId ? (
            <Link to={`/customers/${customerId}`}>{customerOf(purchase)}</Link>
          ) : (
            customerOf(purchase)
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
      </div>
    </SidePanelGroup>
  );
}

function addressLines({
  address,
  postalCode,
  city,
  region,
  country,
}: Purchase): string[] {
  const town = [postalCode, city].filter(Boolean).join(' ');
  const place = [town, region, country].filter(Boolean).join(', ');

  return [address ?? '', place].filter((line) => line !== '');
}
