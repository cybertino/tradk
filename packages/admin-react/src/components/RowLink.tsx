import { Link } from '../features/pages/components/Link.js';

export interface RowLinkProps {
  to: string;
  /** Whether what it opens is shown. */
  current?: boolean;
  children: string;
}

/** The link of a list's row: a click anywhere in the row follows it. The row has to be `relative`. */
export function RowLink(props: RowLinkProps) {
  return (
    <Link
      {...props}
      className="wrap-anywhere outline-none after:absolute after:inset-0 after:transition-colors hover:no-underline hover:after:bg-foreground/4 focus-visible:after:ring-2 focus-visible:after:ring-ring/60 focus-visible:after:ring-inset"
    />
  );
}
