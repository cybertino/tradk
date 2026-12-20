import { HeaderButton, useAdmin } from '@tradk/admin-react';
import { PlusIcon } from 'lucide-react';

interface AddButtonProps {
  /** The page for a new one. */
  path: string;
  children: string;
}

/** For a list's header. */
export function AddButton({ path, children }: AddButtonProps) {
  const { navigate } = useAdmin();

  return (
    <HeaderButton
      icon={<PlusIcon />}
      intent="primary"
      onPress={() => navigate(path)}
    >
      {children}
    </HeaderButton>
  );
}
