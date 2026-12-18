import { HeaderButton, useAdmin } from '@tradk/admin-react';
import { PlusIcon } from 'lucide-react';

/** Goes to `path`, the page for a new product. */
export function NewProductButton({ path }: { path: string }) {
  const { navigate } = useAdmin();

  return (
    <HeaderButton
      icon={<PlusIcon />}
      intent="primary"
      onPress={() => navigate(path)}
    >
      Add product
    </HeaderButton>
  );
}
