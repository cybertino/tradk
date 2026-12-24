interface RunningPreview {
  url: string;
  close(): Promise<void>;
}

/** Shows a preview's address, and keeps it running until it's stopped. */
export async function runPreview(
  title: string,
  preview: RunningPreview,
): Promise<void> {
  console.log(`${title}: ${preview.url}\nStop it with Ctrl+C.`);

  await stopped();
  await preview.close();
}

/** The port in `--port`. */
export function parsePort(
  port: string | undefined,
  defaultPort: number,
): number {
  const parsed = Number(port ?? defaultPort);

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`--port ${port}: expected a port, e.g. ${defaultPort}.`);
  }

  return parsed;
}

function stopped(): Promise<void> {
  return new Promise((resolve) => {
    process.once('SIGINT', () => resolve());
    process.once('SIGTERM', () => resolve());
  });
}
