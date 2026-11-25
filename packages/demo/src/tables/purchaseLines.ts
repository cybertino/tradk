import { Table, one, primaryKey, foreignKey, columnsOf } from '@tradk/db';
import { uuid, integer, varchar, money } from '@tradk/postgres';
import Purchases from './purchases.js';
import Products from './products.js';

/**
 * Cases:
 * - three-column composite primary key
 * - composite foreign key to the target's (composite) primary key, with an
 *   `onDelete` action
 * - relation over that composite foreign key (`purchase`)
 * - foreign key to a non-key column of another table (`productSku` →
 *   `products.product_sku`), and a relation over it (`product`)
 * - composite self-reference: a line can be a correction of another line
 *   in the same purchase (`correctedLineNo`), pointing to the table's own
 *   primary key
 */
export default class PurchaseLines extends Table('purchase_lines') {
  storeId = uuid().notNull();
  purchaseNumber = integer().notNull();
  lineNo = integer().notNull();
  productSku = varchar()
    .notNull()
    .references(() => columnsOf(Products).sku);
  quantity = integer().notNull().default(1);
  unitPrice = money().notNull();
  correctedLineNo = integer();

  purchase = one(() => Purchases, [this.storeId, this.purchaseNumber]);
  product = one(() => Products, this.productSku);
  corrects = one(() => PurchaseLines, [
    this.storeId,
    this.purchaseNumber,
    this.correctedLineNo,
  ]);

  protected constraints() {
    return [
      primaryKey([this.storeId, this.purchaseNumber, this.lineNo]),
      foreignKey([this.storeId, this.purchaseNumber], () => Purchases, {
        onDelete: 'cascade',
      }),
      // → its own primary key
      foreignKey(
        [this.storeId, this.purchaseNumber, this.correctedLineNo],
        () => PurchaseLines,
      ),
    ];
  }
}
