import { PlusIcon } from 'lucide-react';

interface AddLabelProps {
  type: 'Shared' | 'Custom';
  /** Only the type, for buttons side by side. */
  short: boolean;
}

/** In a button that adds an option of the type. */
export function AddLabel({ type, short }: AddLabelProps) {
  return (
    <>
      <PlusIcon />
      {short ? (
        <span>
          <span className="sr-only">Add</span> {type}{' '}
          <span className="sr-only">option</span>
        </span>
      ) : (
        `Add ${type.toLowerCase()} option`
      )}
    </>
  );
}
