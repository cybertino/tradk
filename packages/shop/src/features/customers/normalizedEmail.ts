/** An email as `Customers.email` has it. Missing values stay as they are. */
export function normalizedEmail<T extends string | null | undefined>(email: T): T {
  return (email?.trim().toLowerCase() ?? email) as T;
}
