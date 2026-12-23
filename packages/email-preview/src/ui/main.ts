import type { EmailInfo, MailerInfo, Rendered } from '../shared/api.js';
import { client, onChanges } from './client.js';
import { dataForm } from './dataForm.js';
import { byId, h } from './dom.js';
import { hasDarkStyles, withTheme, type Theme } from './themes.js';

type Tab = 'preview' | 'text' | 'html';

const page = {
  sidebar: byId('sidebar'),
  toggleData: byId<HTMLButtonElement>('toggle-data'),
  emails: byId('emails'),
  sample: byId<HTMLSelectElement>('sample'),
  reset: byId<HTMLButtonElement>('reset'),
  form: byId('form'),
  json: byId<HTMLTextAreaElement>('json'),
  asJson: byId<HTMLInputElement>('as-json'),
  payloadForm: byId<HTMLFormElement>('payload-form'),
  payload: byId<HTMLTextAreaElement>('payload'),
  payloadError: byId('payload-error'),
  to: byId('to'),
  subject: byId('subject'),
  tabs: byId('tabs'),
  width: byId<HTMLSelectElement>('width'),
  themes: byId('themes'),
  frame: byId<HTMLIFrameElement>('frame'),
  source: byId('source'),
  notice: byId('notice'),
  error: byId('error'),
  sendForm: byId<HTMLFormElement>('send-form'),
  addresses: byId<HTMLInputElement>('addresses'),
  sendButton: byId<HTMLButtonElement>('send'),
  sendResult: byId('send-result'),
};

let mailer: MailerInfo | undefined;
let email: EmailInfo | undefined;
let data: unknown;
/** Changed in the form, or loaded: kept when the email's files change. */
let edited = false;
let rendered: Rendered | undefined;
let tab: Tab = 'preview';
let theme = (localStorage.getItem('theme') ?? 'light') as Theme;
/** Set while a new version of the email loads. */
let scrollY: number | undefined;

// ---------------------------------------------------------------------------
// Emails and their data
// ---------------------------------------------------------------------------

/** Gets the emails (again), and stays on the one that's open. */
async function refresh(): Promise<void> {
  try {
    mailer = await client.emails();
  } catch (error) {
    showError(error);

    return;
  }

  const [name, sample] = openInUrl();

  email = mailer.emails.find((item) => item.name === name) ?? mailer.emails[0];

  showMailer(mailer);

  if (!edited) {
    openSample(sample);
  }

  await render();
}

/** `#email/sample`, so that a reloaded page shows the same one. */
function openInUrl(): string[] {
  return location.hash.slice(1).split('/').map(decodeURIComponent);
}

async function openEmail(name: string): Promise<void> {
  email = mailer?.emails.find((item) => item.name === name);
  edited = false;

  openSample();
  showEmails();

  await render();
}

function openSample(wanted?: string): void {
  const names = Object.keys(email?.samples ?? {});
  const name = wanted && names.includes(wanted) ? wanted : names[0];

  page.sample.replaceChildren(
    ...names.map((item) =>
      h('option', { value: item, selected: item === name }, item),
    ),
  );

  if (email) {
    const parts = [email.name, name ?? ''].map(encodeURIComponent);

    history.replaceState(null, '', `#${parts.join('/')}`);
    page.payload.value =
      localStorage.getItem(`payload:${email.name}`) ?? '{ "id": "" }';
  }

  page.payloadError.textContent = '';
  setData(name === undefined ? undefined : email!.samples[name], false);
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

async function loadPayload(): Promise<void> {
  page.payloadError.textContent = '';

  try {
    const payload = JSON.parse(page.payload.value) as unknown;
    const loaded = await client.load({ email: email!.name, payload });

    localStorage.setItem(`payload:${email!.name}`, page.payload.value);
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
  if (!email || data === undefined) {
    rendered = undefined;
    showRendered();
    hideError();

    return;
  }

  const current = ++renders;

  try {
    const result = await client.render({ email: email.name, data });

    // A later change may have been faster
    if (current === renders) {
      rendered = result;
      hideError();
      showRendered();
    }
  } catch (error) {
    if (current === renders) {
      showError(error);
    }
  }
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

function showMailer({ canLoad, transport }: MailerInfo): void {
  const logs = transport === 'log';

  showEmails();

  page.payloadForm.hidden = !canLoad;
  page.sendButton.disabled = logs;
  page.sendButton.textContent = logs ? 'Send test' : `Send test (${transport})`;
  page.sendButton.title = logs
    ? 'The mailer only logs emails. Give it a transport that sends them, e.g. useSmtp().'
    : '';
}

function showEmails(): void {
  page.emails.replaceChildren(
    ...(mailer?.emails ?? []).map(({ name }) =>
      h(
        'button',
        {
          type: 'button',
          className: name === email?.name ? 'open' : '',
          onclick: () => void openEmail(name),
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
      ? 'This email has no samples. Add `samples` to its defineEmail().'
      : dataForm(data, changeData),
  );
}

function showRendered(): void {
  page.to.textContent = rendered?.to ?? 'nobody: the data has no address';
  page.subject.textContent = rendered?.subject ?? '';

  for (const button of page.tabs.querySelectorAll('button')) {
    button.classList.toggle('open', button.dataset.tab === tab);
  }

  page.frame.hidden = tab !== 'preview';
  page.source.hidden = tab === 'preview';
  page.source.textContent =
    (tab === 'text' ? rendered?.text : rendered?.html) ?? '';

  showEmail();
}

function showEmail(): void {
  const html = rendered?.html ?? '';

  for (const button of page.themes.querySelectorAll('button')) {
    const open = button.dataset.theme === theme;

    button.classList.toggle('open', open);
    button.setAttribute('aria-pressed', String(open));
  }

  page.notice.textContent =
    rendered && theme === 'dark' && !hasDarkStyles(html)
      ? 'This email has no dark styles (`prefers-color-scheme: dark`).'
      : '';

  page.frame.className = `${page.width.value} ${theme}`;
  keepScroll();
  page.frame.srcdoc = withTheme(html, theme);
}

/** Remembers where the email is scrolled to, until its next version has loaded. */
function keepScroll(): void {
  scrollY ??= page.frame.contentWindow?.scrollY;
}

function restoreScroll(): void {
  page.frame.contentWindow?.scrollTo(0, scrollY ?? 0);
  scrollY = undefined;
}

function chooseTheme(chosen: Theme): void {
  theme = chosen;
  localStorage.setItem('theme', theme);

  showEmail();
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

function hideError(): void {
  page.error.hidden = true;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function firstLine(error: unknown): string {
  return message(error).split('\n')[0]!;
}

// ---------------------------------------------------------------------------
// Test sends
// ---------------------------------------------------------------------------

async function sendTest(): Promise<void> {
  const to = page.addresses.value.split(/[\s,;]+/).filter(Boolean);

  localStorage.setItem('addresses', page.addresses.value);
  page.sendButton.disabled = true;
  page.sendResult.textContent = 'Sending…';

  try {
    const { sent } = await client.send({ email: email!.name, data, to });

    page.sendResult.textContent = `Sent to ${sent}.`;
  } catch (error) {
    page.sendResult.textContent = firstLine(error);
  } finally {
    page.sendButton.disabled = false;
  }
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

function submit(form: HTMLFormElement, action: () => Promise<void>): void {
  form.onsubmit = (event) => {
    event.preventDefault();
    void action();
  };
}

function changeJson(): void {
  try {
    changeData(JSON.parse(page.json.value));
    page.json.setCustomValidity('');
  } catch {
    page.json.setCustomValidity('Not valid JSON');
  }
}

page.sample.onchange = () => {
  openSample(page.sample.value);
  void render();
};
page.reset.onclick = page.sample.onchange;
page.asJson.onchange = showData;
page.json.oninput = changeJson;
page.width.onchange = showEmail;
page.frame.onload = restoreScroll;
page.toggleData.onclick = () => showSidebar(page.sidebar.hidden !== false);
page.themes.onclick = (event) => {
  const chosen = (event.target as HTMLElement).dataset.theme;

  if (chosen) {
    chooseTheme(chosen as Theme);
  }
};
page.tabs.onclick = (event) => {
  const chosen = (event.target as HTMLElement).dataset.tab;

  if (chosen) {
    tab = chosen as Tab;
    showRendered();
  }
};
page.addresses.value = localStorage.getItem('addresses') ?? '';

showSidebar(localStorage.getItem('sidebar') !== 'hidden');
submit(page.payloadForm, loadPayload);
submit(page.sendForm, sendTest);
onChanges(() => void refresh());

await refresh();
