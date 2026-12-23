import { Column, Row, Section } from 'react-email';

export interface OrderItem {
  name: string;
  variantName: string | null;
  quantity: number;
  /** In the currency's smallest unit. */
  total: number;
}

export interface OrderItemsProps {
  items: OrderItem[];
  total: number;
  currency: string;
}

export function OrderItems({ items, total, currency }: OrderItemsProps) {
  const money = (amount: number) => formatMoney(amount, currency);

  return (
    <Section style={{ margin: '24px 0' }}>
      {items.map((item, index) => (
        <Row key={index}>
          <Column className="text line" style={nameStyle}>
            {item.name}
            <br />
            <span className="muted" style={{ color: '#6b6b76' }}>
              {[item.variantName, `× ${item.quantity}`]
                .filter(Boolean)
                .join(' ')}
            </span>
          </Column>
          <Column className="text line" style={priceStyle}>
            {money(item.total)}
          </Column>
        </Row>
      ))}

      <Row>
        <Column className="text" style={{ ...nameStyle, ...totalStyle }}>
          Total
        </Column>
        <Column className="text" style={{ ...priceStyle, ...totalStyle }}>
          {money(total)}
        </Column>
      </Row>
    </Section>
  );
}

/** Currencies differ in how many digits their smallest unit has. */
function formatMoney(amount: number, currency: string): string {
  const format = new Intl.NumberFormat('en', { style: 'currency', currency });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;

  return format.format(amount / 10 ** digits);
}

const nameStyle = {
  padding: '12px 0',
  borderBottom: '1px solid #e4e4ea',
  color: '#1e1e26',
  fontSize: '15px',
  lineHeight: '22px',
};

const priceStyle = {
  ...nameStyle,
  width: '110px',
  textAlign: 'right' as const,
  verticalAlign: 'top' as const,
};

const totalStyle = { borderBottom: 'none', fontWeight: 'bold' };
