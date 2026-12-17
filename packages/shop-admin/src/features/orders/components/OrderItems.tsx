import { formatMoney } from '@tradk/admin-react';

import type { BaseOrder } from '../order.types.js';
import { totalOf } from '../utils/orderTexts.js';

export function OrderItems({ order }: { order: BaseOrder }) {
  return (
    <section className="tradk-section">
      <h2>Items</h2>

      <div className="tradk-list">
        {order.items.map((item) => (
          <div key={item.id} className="tradk-card">
            <div>
              {item.name}
              {item.variantName && `, ${item.variantName}`}
              {item.sku && <small>{item.sku}</small>}
            </div>

            {item.kind === 'product' && (
              <span className="tradk-muted">
                {item.quantity} × {formatMoney(item.unitPrice)}
              </span>
            )}

            <span>{formatMoney(item.total)}</span>
          </div>
        ))}
      </div>

      <p>
        <strong>Total: {totalOf(order)}</strong>
      </p>
    </section>
  );
}
