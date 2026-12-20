/** A list with one of its items at the place of another. */
export function moved<T>(items: T[], from: number, to: number): T[] {
  const others = items.filter((_, i) => i !== from);

  return [...others.slice(0, to), items[from]!, ...others.slice(to)];
}
