/** `ProductVariants.optionsKey`: the same for the same option values. */
export function optionsKeyOf(valueIds: string[]): string {
  return [...valueIds].sort().join(',');
}
