import { SaleDocument } from './components/SaleDocument.tsx';
import type { Sale } from './document.types.ts';
import { formatDate } from './formatDate.ts';

export interface OrderSummaryProps {
  order: Sale & { number: number };
}

export default function OrderSummary({ order }: OrderSummaryProps) {
  return (
    <SaleDocument
      title={`Order #${order.number}`}
      facts={[['Date', formatDate(order.createdAt)]]}
      sale={order}
    />
  );
}
