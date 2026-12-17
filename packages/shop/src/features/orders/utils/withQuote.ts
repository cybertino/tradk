type WithQuote<O extends { quote: object }> = Omit<O, 'quote'> &
  Omit<O['quote'], keyof O>;

/** The quote has who ordered and for how much. What both have, like `id`, is the order's. */
export function withQuote<O extends { quote: object }>({
  quote,
  ...order
}: O): WithQuote<O> {
  return { ...quote, ...order } as WithQuote<O>;
}
