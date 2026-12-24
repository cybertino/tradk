import {
  byId,
  call,
  firstLine,
  startPage,
  submit,
  toggle,
} from '@tradk/template-preview/ui';

import type {
  MailerInfo,
  Rendered,
  SendRequest,
  SendResult,
} from '../shared/api.js';
import { hasDarkStyles, withTheme, type Theme } from './themes.js';

type Tab = 'preview' | 'text' | 'html';

const page = {
  to: byId('to'),
  subject: byId('subject'),
  tabs: byId('tabs'),
  width: byId<HTMLSelectElement>('width'),
  themes: byId('themes'),
  frame: byId<HTMLIFrameElement>('frame'),
  source: byId('source'),
  notice: byId('notice'),
  sendForm: byId<HTMLFormElement>('send-form'),
  addresses: byId<HTMLInputElement>('addresses'),
  sendButton: byId<HTMLButtonElement>('send'),
  sendResult: byId('send-result'),
};

let rendered: Rendered | undefined;
let tab: Tab = 'preview';
let theme = (localStorage.getItem('theme') ?? 'light') as Theme;
/** Set while a new version of the email loads. */
let scrollY: number | undefined;

// ---------------------------------------------------------------------------
// The email
// ---------------------------------------------------------------------------

function show(result: Rendered | undefined): void {
  rendered = result;

  page.to.textContent = rendered?.to ?? 'nobody: the data has no address';
  page.subject.textContent = rendered?.subject ?? '';

  showTab();
}

function showTab(): void {
  toggle(page.tabs, tab);

  page.frame.hidden = tab !== 'preview';
  page.source.hidden = tab === 'preview';
  page.source.textContent =
    (tab === 'text' ? rendered?.text : rendered?.html) ?? '';

  showEmail();
}

function showEmail(): void {
  const html = rendered?.html ?? '';

  toggle(page.themes, theme);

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

// ---------------------------------------------------------------------------
// Test sends
// ---------------------------------------------------------------------------

async function showTransport(): Promise<void> {
  const { transport } = await call<MailerInfo>('/api/mailer');
  const logs = transport === 'log';

  page.sendButton.disabled = logs;
  page.sendButton.textContent = logs ? 'Send test' : `Send test (${transport})`;
  page.sendButton.title = logs
    ? 'The mailer only logs emails. Give it a transport that sends them, e.g. useSmtp().'
    : '';
}

async function sendTest(): Promise<void> {
  const email = preview.current();

  if (!email) {
    return;
  }

  const to = page.addresses.value.split(/[\s,;]+/).filter(Boolean);

  localStorage.setItem('addresses', page.addresses.value);
  page.sendButton.disabled = true;
  page.sendResult.textContent = 'Sending…';

  try {
    const { sent, withoutAttachments } = await call<SendResult>('/api/send', {
      ...email,
      to,
    } satisfies SendRequest);

    page.sendResult.textContent = withoutAttachments
      ? `Sent to ${sent}, without attachments.`
      : `Sent to ${sent}.`;
  } catch (error) {
    page.sendResult.textContent = firstLine(error);
  } finally {
    page.sendButton.disabled = false;
  }
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

page.width.onchange = showEmail;
page.frame.onload = restoreScroll;
page.themes.onclick = (event) => {
  const chosen = (event.target as HTMLElement).dataset.value;

  if (chosen) {
    chooseTheme(chosen as Theme);
  }
};
page.tabs.onclick = (event) => {
  const chosen = (event.target as HTMLElement).dataset.value;

  if (chosen) {
    tab = chosen as Tab;
    showTab();
  }
};
page.addresses.value = localStorage.getItem('addresses') ?? '';
submit(page.sendForm, sendTest);

const preview = await startPage<Rendered>({
  render: (request) => call('/api/render', request),
  show,
  refresh: showTransport,
});
