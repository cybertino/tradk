/** An email as `Customers.email` has it: `null` if it's empty, so any number of customers can have none. */
export function normalizedEmail(
  email: string | null | undefined,
): string | null | undefined {
  if (email === undefined) {
    return undefined;
  }

  return email?.trim().toLowerCase() || null;
}
