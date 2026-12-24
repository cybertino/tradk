/** Quotes have no numbers, so people get the start of the id. */
export function quoteNumber(quoteId: string): string {
  return quoteId.slice(0, 8).toUpperCase();
}
