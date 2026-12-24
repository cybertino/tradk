import { SidePanelGroup } from '@tradk/admin-react';
import { Button } from '@tradk/admin-react/primitives';
import { FileTextIcon } from 'lucide-react';

import type { OrderDocument } from '../../server/admin/orderDocuments';

const LABELS: Record<OrderDocument, string> = {
  summary: 'Order',
  quote: 'Quote',
};

/** The order's PDFs, each in a tab of its own. */
export function OrderDocuments({ order }: { order: { id: string } }) {
  return (
    <SidePanelGroup title="Documents">
      <div className="flex flex-wrap gap-2">
        {Object.entries(LABELS).map(([name, label]) => (
          <Button
            key={name}
            variant="outline"
            size="sm"
            render={
              <a
                href={`/api/admin/documents/${order.id}/${name}`}
                target="_blank"
                rel="noreferrer"
              />
            }
          >
            <FileTextIcon />
            {label}
          </Button>
        ))}
      </div>
    </SidePanelGroup>
  );
}
