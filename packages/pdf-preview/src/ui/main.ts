import { byId, call, startPage } from '@tradk/template-preview/ui';

import type { Rendered } from '../shared/api.js';

const page = {
  filename: byId('filename'),
  open: byId<HTMLAnchorElement>('open'),
  download: byId<HTMLAnchorElement>('download'),
  frame: byId<HTMLIFrameElement>('frame'),
};

let url: string | undefined;

/** In the browser's own viewer. */
function show(rendered: Rendered | undefined): void {
  const previous = url;

  url = rendered && urlOf(rendered);

  page.filename.textContent = rendered?.filename ?? '';
  page.frame.src = url ?? 'about:blank';

  for (const link of [page.open, page.download]) {
    link.hidden = !url;
    link.href = url ?? '';
  }

  page.download.download = rendered?.filename ?? '';

  if (previous) {
    URL.revokeObjectURL(previous);
  }
}

function urlOf({ content }: Rendered): string {
  const bytes = Uint8Array.from(atob(content), (char) => char.charCodeAt(0));

  return URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
}

await startPage<Rendered>({
  render: (request) => call('/api/render', request),
  show,
});
