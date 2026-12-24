import type { ItemRequest } from '@tradk/template-preview';

/** What the page asks the preview's server, and gets back. */

export interface MailerInfo {
  /** The transport's name, e.g. `smtp`. */
  transport: string;
}

export interface SendRequest extends ItemRequest {
  to: string[];
}

export interface SendResult {
  /** To how many addresses. */
  sent: number;
  /** The email has attachments, which need a real payload. */
  withoutAttachments: boolean;
}

export interface Rendered {
  to?: string | undefined;
  subject: string;
  html: string;
  text: string;
}
