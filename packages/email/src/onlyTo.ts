/** Whether `onlyTo` lets an email go to this address. */
export function isAllowed(onlyTo: string[] | undefined, to: string): boolean {
  return (
    onlyTo === undefined ||
    onlyTo.some((allowed) => addressOf(allowed) === addressOf(to))
  );
}

/** `ada@example.com` for `Ada <Ada@example.com>`. */
function addressOf(recipient: string): string {
  const address = /<([^<>]+)>\s*$/.exec(recipient)?.[1] ?? recipient;

  return address.trim().toLowerCase();
}
