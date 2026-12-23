import type { ReactNode } from 'react';

import { useLayout } from '../hooks/useLayout.js';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
} from '../primitives/AlertDialog.js';

export interface DialogProps {
  open: boolean;
  title: string;
  /** With Escape. Its content has a button for it. */
  onClose(): void;
  /** Usually a form, with its buttons in `<DialogActions>`. */
  children: ReactNode;
}

/** Asks for something small over the page, e.g. an address. To only ask whether to go on, use `<ConfirmButton>`. */
export function Dialog({ open, title, onClose, children }: DialogProps) {
  const { dialogOutlet } = useLayout();

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent container={dialogOutlet}>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        {children}
      </AlertDialogContent>
    </AlertDialog>
  );
}

export { AlertDialogFooter as DialogActions } from '../primitives/AlertDialog.js';
