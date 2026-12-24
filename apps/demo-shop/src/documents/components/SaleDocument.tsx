import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { ReactNode } from 'react';

import type { Sale } from '../document.types.ts';
import { colors, fontFamily } from '../theme.ts';
import { SaleItems } from './SaleItems.tsx';

export interface SaleDocumentProps {
  title: string;
  /** Next to the title, by their labels. */
  facts: [label: string, value: string][];
  sale: Sale;
  /** Below the items. */
  children?: ReactNode;
}

/** What the shop's documents have in common: who, what and for how much. */
export function SaleDocument({
  title,
  facts,
  sale,
  children,
}: SaleDocumentProps) {
  return (
    <Document title={title} author="Demo shop">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.shop}>Demo shop</Text>
            <Text style={styles.muted}>orders@example.com</Text>
          </View>

          <View style={styles.facts}>
            <Text style={styles.title}>{title}</Text>
            {facts.map(([label, value]) => (
              <Text key={label}>
                <Text style={styles.muted}>{label} </Text>
                {value}
              </Text>
            ))}
          </View>
        </View>

        <Customer sale={sale} />
        <SaleItems
          items={sale.items}
          total={sale.total}
          currency={sale.currency}
        />

        {sale.note && <Text style={styles.note}>Note: {sale.note}</Text>}
        {children}

        <Text
          fixed
          style={styles.footer}
          render={({ pageNumber, totalPages }) =>
            `${title}, page ${pageNumber} of ${totalPages}`
          }
        />
      </Page>
    </Document>
  );
}

function Customer({ sale }: { sale: Sale }) {
  const city = [sale.city, sale.region, sale.postalCode]
    .filter(Boolean)
    .join(' ');
  const lines = [
    sale.name,
    sale.address,
    city,
    sale.country,
    sale.email,
    sale.phone,
  ].filter(Boolean);

  if (lines.length === 0) {
    return null;
  }

  return (
    <View style={styles.customer}>
      <Text style={styles.muted}>For</Text>
      {lines.map((line, index) => (
        <Text key={index}>{line}</Text>
      ))}
    </View>
  );
}

// Without `lineHeight`: react-pdf applies it again each time it lays out a page, which it does for page numbers
const styles = StyleSheet.create({
  page: {
    padding: 48,
    paddingBottom: 72,
    color: colors.text,
    fontFamily,
    fontSize: 10,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between' },
  shop: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: 700,
  },
  facts: { alignItems: 'flex-end', gap: 2 },
  title: { fontSize: 16, fontWeight: 700 },
  muted: { color: colors.muted },
  customer: { marginTop: 32, gap: 2 },
  note: { marginTop: 24 },
  footer: {
    position: 'absolute',
    bottom: 32,
    left: 48,
    right: 48,
    color: colors.muted,
    fontSize: 8,
    textAlign: 'center',
  },
});
