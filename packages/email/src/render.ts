import type { Email } from './email.js';

/** What an email looks like, before it's sent to anyone. */
export interface RenderedEmail {
  /** Missing if the data has no address. */
  to: string | undefined;
  subject: string;
  html: string;
  text: string;
}

export async function renderEmail<TData extends object>(
  email: Email<any, TData>,
  data: TData,
): Promise<RenderedEmail> {
  // Here, so an app that only enqueues emails doesn't load them
  const [{ render, toPlainText }, { createElement }, { default: Template }] =
    await Promise.all([
      import('@react-email/render'),
      import('react'),
      email.template(),
    ]);

  const html = await render(createElement(Template, data));

  return {
    to: email.to(data) || undefined,
    subject: email.subject(data),
    html,
    text: toPlainText(html),
  };
}
