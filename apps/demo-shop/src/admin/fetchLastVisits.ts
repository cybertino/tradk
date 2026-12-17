/** Stands for another service, which takes many ids at once. */
export async function fetchLastVisits(
  customerIds: string[],
): Promise<Record<string, string>> {
  console.info(`fetchLastVisits: ${customerIds.length} customers in one call`);

  await new Promise((resolve) => setTimeout(resolve, 300));

  return Object.fromEntries(
    customerIds.map((id, i) => [id, `${i + 1} days ago`]),
  );
}
