import { Button, ErrorMessage, useAction } from '@tradk/admin-react';
import { useState } from 'react';

import type { EmailLogRoutes } from '../routes.js';

interface RetryButtonProps {
  id: string;
  routes: EmailLogRoutes;
}

/** For an email that failed. The list is loaded again after it. */
export function RetryButton({ id, routes }: RetryButtonProps) {
  const { run, running } = useAction(routes.retryEmail);
  const [error, setError] = useState<string>();

  async function retry(): Promise<void> {
    const [, failed] = await run({ params: { id } });

    setError(failed?.message);
  }

  return (
    <>
      {error && <ErrorMessage message={error} />}
      <Button disabled={running} onPress={() => void retry()}>
        Try again
      </Button>
    </>
  );
}
