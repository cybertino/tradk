import { useEffect } from 'react';

import { Button } from '../../../components/Button.js';
import { useLayout } from '../../../hooks/useLayout.js';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '../../../primitives/AlertDialog.js';

interface LeaveDialogProps {
  open: boolean;
  onStay(): void;
  onDiscard(): void;
}

/** Before a page with unsaved changes is left. */
export function LeaveDialog({ open, onStay, onDiscard }: LeaveDialogProps) {
  const { dialogOutlet } = useLayout();

  // Escape is only for the question, not also for a panel below it, which would ask again
  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onStay();
      }
    }

    window.addEventListener('keydown', handleKey, { capture: true });

    return () =>
      window.removeEventListener('keydown', handleKey, { capture: true });
  }, [open, onStay]);

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onStay()}>
      <AlertDialogContent container={dialogOutlet}>
        <AlertDialogTitle>Discard your changes?</AlertDialogTitle>
        <AlertDialogDescription>
          They haven't been saved.
        </AlertDialogDescription>

        <AlertDialogFooter>
          <Button onPress={onStay}>Keep editing</Button>
          <Button intent="danger" onPress={onDiscard}>
            Discard
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
