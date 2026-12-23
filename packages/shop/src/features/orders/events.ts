import { defineEvent } from '@tradk/framework';

/** An order was placed: its quote is ordered, and its items reserved. */
export const orderPlaced = defineEvent<{ orderId: string }>();

/** The customer has the order's items: they're out of stock. */
export const orderCompleted = defineEvent<{ orderId: string }>();

/** The order was cancelled: its items can be sold again. */
export const orderCancelled = defineEvent<{ orderId: string }>();
