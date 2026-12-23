import { Button, Heading, Text } from 'react-email';

import { EmailLayout } from './components/EmailLayout.tsx';
import { OrderItems, type OrderItem } from './components/OrderItems.tsx';

/** What the email needs of an order; `getOrder()` returns more. */
export interface OrderConfirmationProps {
  siteUrl: string;
  order: {
    number: number;
    name: string | null;
    email: string | null;
    address: string | null;
    city: string | null;
    postalCode: string | null;
    country: string | null;
    currency: string;
    total: number;
    items: OrderItem[];
  };
}

export default function OrderConfirmation({
  siteUrl,
  order,
}: OrderConfirmationProps) {
  const city = [order.postalCode, order.city].filter(Boolean).join(' ');
  const address = [order.address, city, order.country].filter(Boolean);

  return (
    <EmailLayout preview={`We've got your order #${order.number}.`}>
      <Heading className="text" style={headingStyle}>
        Thank you{order.name ? `, ${order.name}` : ''}!
      </Heading>
      <Text className="text" style={textStyle}>
        We've got your order #{order.number}, and will let you know when it's on
        its way.
      </Text>

      <OrderItems
        items={order.items}
        total={order.total}
        currency={order.currency}
      />

      {address.length > 0 && (
        <Text className="muted" style={{ ...textStyle, color: '#6b6b76' }}>
          Delivery to: {address.join(', ')}
        </Text>
      )}

      <Button className="button" href={siteUrl} style={buttonStyle}>
        Back to the shop
      </Button>
    </EmailLayout>
  );
}

const headingStyle = { margin: '0 0 16px', color: '#1e1e26', fontSize: '24px' };

const textStyle = {
  margin: '0 0 16px',
  color: '#1e1e26',
  fontSize: '15px',
  lineHeight: '22px',
};

const buttonStyle = {
  padding: '12px 20px',
  borderRadius: '6px',
  backgroundColor: '#6d3fd1',
  color: '#ffffff',
  fontSize: '15px',
  fontWeight: 'bold',
};
