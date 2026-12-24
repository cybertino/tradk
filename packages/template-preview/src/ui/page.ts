import type { ItemInfo, ItemList, ItemRequest } from '../api.js';
import { call, onChanges } from './client.js';
import { submit } from './controls.js';
import { dataForm } from './dataForm.js';
import { byId, h } from './dom.js';

export interface PageOptions<R> {
  /** Makes an item of data, e.g. with `call('/api/render', request)`. */
  render(request: ItemRequest): Promise<R>;
  /** Shows what was made. `undefined` if there's no data. */
  show(rendered: R | undefined): void;
  /** Runs before the items are shown, again after each change of the files. */
  refresh?(): Promise<void>;
}

export interface PreviewPage {
  /** What's shown now. */
  current(): ItemRequest | undefined;
}

const page = {
  sidebar: byId('sidebar'),
  toggleData: byId<HTMLButtonElement>('toggle-data'),
  items: byId('items'),
  sample: byId<HTMLSelectElement>('sample'),
  reset: byId<HTMLButtonElement>('reset'),
  form: byId('form'),
  json: byId<HTMLTextAreaElement>('json'),
  asJson: byId<HTMLInputElement>('as-json'),
  payloadForm: byId<HTMLFormElement>('payload-form'),
  payload: byId<HTMLTextAreaElement>('payload'),
  payloadError: byId('payload-error'),
  error: byId('error'),
};

let options: PageOptions<any>;
let list: ItemList | undefined;
let item: ItemInfo | undefined;
let data: unknown;
/** Changed in the form, or loaded: kept when the app's files change. */
let edited = false;

/**
 * Runs the sidebar, with the items and their data, and has the item shown again
 * after each change. A preview's page starts with it.
 */
export async function startPage<R>(
  pageOptions: PageOptions<R>,
): Promise<PreviewPage> {
  options = pageOptions;

  listen();
  showSidebar(localStorage.getItem('sidebar') !== 'hidden');
  onChanges(() => void refresh());

  await refresh();

  return {
    current: () =>
      item && data !== undefined ? { name: item.name, data } : undefined,
  };
}

function listen(): void {
  page.sample.onchange = () => {
    openSample(page.sample.value);
    void render();
  };
  page.reset.onclick = page.sample.onchange;
  page.asJson.onchange = showData;
  page.json.oninput = changeJson;
  page.toggleData.onclick = () => showSidebar(page.sidebar.hidden !== false);
  submit(page.payloadForm, loadPayload);
}

// ---------------------------------------------------------------------------
// Items and their data
// ---------------------------------------------------------------------------

/** Gets the items (again), and stays on the one that's open. */
async function refresh(): Promise<void> {
  try {
    list = await call<ItemList>('/api/items');
    await options.refresh?.();
  } catch (error) {
    showError(error);

    return;
  }

  const [name, sample] = openInUrl();

  item = list.items.find((other) => other.name === name) ?? list.items[0];
  page.payloadForm.hidden = !list.canLoad;

  showItems();

  if (!edited) {
    openSample(sample);
  }

  await render();
}

/** `#item/sample`, so that a reloaded page shows the same one. */
function openInUrl(): string[] {
  return location.hash.slice(1).split('/').map(decodeURIComponent);
}

async function openItem(name: string): Promise<void> {
  item = list?.items.find((other) => other.name === name);
  edited = false;

  openSample();
  showItems();

  await render();
}

function openSample(wanted?: string): void {
  const names = Object.keys(item?.samples ?? {});
  const name = wanted && names.includes(wanted) ? wanted : names[0];

  page.sample.replaceChildren(
    ...names.map((other) =>
      h('option', { value: other, selected: other === name }, other),
    ),
  );

  if (item) {
    const parts = [item.name, name ?? ''].map(encodeURIComponent);

    history.replaceState(null, '', `#${parts.join('/')}`);
    page.payload.value =
      localStorage.getItem(`payload:${item.name}`) ?? '{ "id": "" }';
  }

  page.payloadError.textContent = '';
  setData(name === undefined ? undefined : item!.samples[name], false);
}

function setData(value: unknown, isEdited: boolean): void {
  data = value;
  edited = isEdited;
  page.reset.hidden = !isEdited;

  showData();
}

function changeData(value: unknown): void {
  data = value;
  edited = true;
  page.reset.hidden = false;

  renderSoon();
}

function changeJson(): void {
  try {
    changeData(JSON.parse(page.json.value));
    page.json.setCustomValidity('');
  } catch {
    page.json.setCustomValidity('Not valid JSON');
  }
}

async function loadPayload(): Promise<void> {
  page.payloadError.textContent = '';

  try {
    const payload = JSON.parse(page.payload.value) as unknown;
    const loaded = await call<{ data: unknown }>('/api/load', {
      name: item!.name,
      payload,
    });

    localStorage.setItem(`payload:${item!.name}`, page.payload.value);
    setData(loaded.data, true);
  } catch (error) {
    page.payloadError.textContent = firstLine(error);

    return;
  }

  await render();
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

let timer: ReturnType<typeof setTimeout> | undefined;
let renders = 0;

function renderSoon(): void {
  clearTimeout(timer);
  timer = setTimeout(() => void render(), 150);
}

async function render(): Promise<void> {
  const current = ++renders;

  if (!item || data === undefined) {
    page.error.hidden = true;
    options.show(undefined);

    return;
  }

  try {
    const result = await options.render({ name: item.name, data });

    // A later change may have been faster
    if (current === renders) {
      page.error.hidden = true;
      options.show(result);
    }
  } catch (error) {
    if (current === renders) {
      showError(error);
    }
  }
}

// ---------------------------------------------------------------------------
// The sidebar
// ---------------------------------------------------------------------------

function showItems(): void {
  page.items.replaceChildren(
    ...(list?.items ?? []).map(({ name }) =>
      h(
        'button',
        {
          type: 'button',
          className: name === item?.name ? 'open' : '',
          onclick: () => void openItem(name),
        },
        name,
      ),
    ),
  );
}

function showData(): void {
  const asJson = page.asJson.checked;

  page.json.hidden = !asJson;
  page.form.hidden = asJson;
  page.json.value = data === undefined ? '' : JSON.stringify(data, null, 2);
  page.json.setCustomValidity('');
  page.form.replaceChildren(
    data === undefined
      ? 'There are no samples. Add `samples` where this is defined.'
      : dataForm(data, changeData),
  );
}

function showSidebar(shown: boolean): void {
  page.sidebar.hidden = !shown;
  page.toggleData.classList.toggle('open', shown);
  page.toggleData.setAttribute('aria-expanded', String(shown));
  localStorage.setItem('sidebar', shown ? 'shown' : 'hidden');
}

function showError(error: unknown): void {
  page.error.hidden = false;
  page.error.textContent = message(error);
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function firstLine(error: unknown): string {
  return message(error).split('\n')[0]!;
}
