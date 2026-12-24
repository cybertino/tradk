import { StyleSheet, Text, View } from '@react-pdf/renderer';

import { formatMoney } from '../../utils/formatMoney.ts';
import type { SaleItem } from '../document.types.ts';
import { colors } from '../theme.ts';

export interface SaleItemsProps {
  items: SaleItem[];
  total: number;
  currency: string;
}

/** A table, whose head is repeated on each page. */
export function SaleItems({ items, total, currency }: SaleItemsProps) {
  return (
    <View style={styles.table}>
      <View fixed style={[styles.row, styles.head]}>
        <Text style={styles.name}>Item</Text>
        <Text style={styles.quantity}>Quantity</Text>
        <Text style={styles.money}>Price</Text>
        <Text style={styles.money}>Total</Text>
      </View>

      {items.map((item, index) => (
        <ItemRow key={index} item={item} currency={currency} />
      ))}

      <View wrap={false} style={[styles.row, styles.total]}>
        <Text style={styles.name}>Total</Text>
        <Text style={styles.money}>{formatMoney(total, currency)}</Text>
      </View>
    </View>
  );
}

function ItemRow({ item, currency }: { item: SaleItem; currency: string }) {
  const details = [item.variantName, item.sku].filter(Boolean).join(', ');

  return (
    <View wrap={false} style={styles.row}>
      <View style={styles.name}>
        <Text>{item.name}</Text>
        {details !== '' && <Text style={styles.details}>{details}</Text>}
      </View>
      <Text style={styles.quantity}>{item.quantity}</Text>
      <Text style={styles.money}>{formatMoney(item.unitPrice, currency)}</Text>
      <Text style={styles.money}>{formatMoney(item.total, currency)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  table: { marginTop: 32 },
  row: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  head: { color: colors.muted },
  total: { borderBottomWidth: 0, fontSize: 12, fontWeight: 700 },
  name: { flex: 1, gap: 2, paddingRight: 16 },
  details: { color: colors.muted, fontSize: 8 },
  quantity: { width: 60, textAlign: 'right' },
  money: { width: 90, textAlign: 'right' },
});
