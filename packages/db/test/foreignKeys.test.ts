import { describe, expect, it } from 'vitest';
import {
  Table,
  columnsOf,
  foreignKey,
  getForeignKeyTarget,
  getTableConfig,
  integer,
  primaryKey,
  string,
  uuid,
} from '../src/index.js';

class Customers extends Table('customers') {
  id = uuid().primaryKey();
  email = string().notNull().unique();
}

class Orders extends Table('orders') {
  id = uuid().primaryKey();
  customerId = uuid()
    .notNull()
    .references(() => Customers, { onDelete: 'cascade' });
  customerEmail = string().references(() => columnsOf(Customers).email);
  parentId = uuid().references(() => Orders);
}

class Shipments extends Table('shipments') {
  storeId = uuid().notNull();
  number = integer().notNull();

  protected constraints() {
    return [primaryKey([this.storeId, this.number])];
  }
}

class Parcels extends Table('parcels') {
  id = uuid().primaryKey();
  storeId = uuid().notNull();
  shipmentNumber = integer().notNull();

  protected constraints() {
    return [foreignKey([this.storeId, this.shipmentNumber], () => Shipments)];
  }
}

const orders = columnsOf(Orders);
const customers = columnsOf(Customers);

describe('getTableConfig().foreignKeys', () => {
  it('lists column-level references to a model, a column and the table itself', () => {
    const { foreignKeys } = getTableConfig(Orders.table);

    expect(foreignKeys).toEqual([
      {
        columns: [orders.customerId],
        foreignColumns: [customers.id],
        onDelete: 'cascade',
        onUpdate: undefined,
      },
      {
        columns: [orders.customerEmail],
        foreignColumns: [customers.email],
        onDelete: undefined,
        onUpdate: undefined,
      },
      {
        columns: [orders.parentId],
        foreignColumns: [orders.id],
        onDelete: undefined,
        onUpdate: undefined,
      },
    ]);
  });

  it('lists table-level foreign keys', () => {
    const parcels = columnsOf(Parcels);
    const shipments = columnsOf(Shipments);
    const { foreignKeys } = getTableConfig(Parcels.table);

    expect(foreignKeys).toHaveLength(1);
    expect(foreignKeys[0]!.columns).toEqual([
      parcels.storeId,
      parcels.shipmentNumber,
    ]);
    expect(foreignKeys[0]!.foreignColumns).toEqual([
      shipments.storeId,
      shipments.number,
    ]);
  });

  it('fails for a reference to a model without a single-column primary key', () => {
    class Labels extends Table('labels') {
      shipment = uuid().references(() => Shipments);
    }

    expect(() => getTableConfig(Labels.table)).toThrow(/composite primary key/);
  });
});

describe('getForeignKeyTarget()', () => {
  it('finds column-level and table-level targets', () => {
    const parcels = columnsOf(Parcels);
    const shipments = columnsOf(Shipments);

    expect(getForeignKeyTarget(Orders.table, [orders.customerId])).toEqual([
      customers.id,
    ]);
    expect(
      getForeignKeyTarget(Parcels.table, [
        parcels.storeId,
        parcels.shipmentNumber,
      ]),
    ).toEqual([shipments.storeId, shipments.number]);
  });

  it('is undefined for columns without a foreign key', () => {
    expect(getForeignKeyTarget(Orders.table, [orders.id])).toBeUndefined();
  });
});
