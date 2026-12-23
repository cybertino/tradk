/** What emails about an order have as their `reference`, to find them in the log. */
export function orderReference(orderId: string): string {
  return `order:${orderId}`;
}
