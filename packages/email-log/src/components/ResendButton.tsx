import {
  Button,
  Dialog,
  DialogActions,
  ErrorMessage,
  HeaderButton,
  PageActions,
  TextInput,
  useAction,
} from '@tradk/admin-react';
import { SendIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import type { EmailLogRoutes } from '../routes.js';
import type { FullEmail } from '../types.js';

interface ResendProps {
  email: FullEmail;
  routes: EmailLogRoutes;
}

/** In the header. Asks where to, then sends the email again as it was. */
export function ResendButton(props: ResendProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <PageActions>
        <HeaderButton icon={<SendIcon />} onPress={() => setOpen(true)}>
          Send again
        </HeaderButton>
      </PageActions>

      <Dialog open={open} title="Send the email again" onClose={close}>
        <ResendForm {...props} onClose={close} />
      </Dialog>
    </>
  );
}

/** The address can be another one, e.g. if the first had a typo. */
function ResendForm({
  email,
  routes,
  onClose,
}: ResendProps & { onClose(): void }) {
  const { run, running } = useAction(routes.resendEmail);
  const [to, setTo] = useState(email.recipient ?? '');
  const [queued, setQueued] = useState(false);
  const [error, setError] = useState<string>();

  async function send(event: FormEvent): Promise<void> {
    event.preventDefault();

    const [, failed] = await run({ params: { id: email.id }, body: { to } });

    setQueued(!failed);
    setError(
      failed?.code === 'EMAIL_NOT_KEPT'
        ? 'What it said was deleted by now.'
        : failed?.message,
    );
  }

  if (queued) {
    return (
      <>
        <p role="status">It will be sent to {to} in a moment.</p>

        <DialogActions>
          <Button onPress={onClose}>Close</Button>
        </DialogActions>
      </>
    );
  }

  return (
    <form className="grid gap-4" onSubmit={send}>
      <TextInput label="To" type="email" value={to} onChange={setTo} />

      {error && <ErrorMessage message={error} />}

      <DialogActions>
        <Button onPress={onClose}>Back</Button>
        <Button submit intent="primary" disabled={running || to === ''}>
          Send
        </Button>
      </DialogActions>
    </form>
  );
}
