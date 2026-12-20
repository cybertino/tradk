import { HeaderButton, PageActions } from '@tradk/admin-react';
import { Card } from '@tradk/admin-react/primitives';
import { SaveIcon, Undo2Icon } from 'lucide-react';
import { type FormEvent, type ReactNode, useId } from 'react';

interface PageFormProps {
  submit: string;
  disabled: boolean;
  /** It can't be submitted yet, only discarded. */
  incomplete?: boolean;
  /** Whether there's something to submit. Without it the form has no buttons. */
  changed?: boolean;
  /** An error that isn't about one field. */
  error?: string;
  onSubmit(): void;
  onDiscard?(): void;
  children: ReactNode;
}

/** A page's main form. Its buttons are in the header. */
export function PageForm({
  submit,
  disabled,
  incomplete = false,
  changed = true,
  error,
  onSubmit,
  onDiscard,
  children,
}: PageFormProps) {
  const id = useId();

  function handleSubmit(event: FormEvent): void {
    event.preventDefault();
    onSubmit();
  }

  return (
    <Card className="max-w-2xl">
      <form id={id} className="grid gap-4" onSubmit={handleSubmit}>
        {children}

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </form>

      {changed && (
        <PageActions>
          {onDiscard && (
            <HeaderButton
              icon={<Undo2Icon />}
              disabled={disabled}
              onPress={onDiscard}
            >
              Discard
            </HeaderButton>
          )}

          <HeaderButton
            icon={<SaveIcon />}
            intent="primary"
            submit
            form={id}
            disabled={disabled || incomplete}
          >
            {submit}
          </HeaderButton>
        </PageActions>
      )}
    </Card>
  );
}
