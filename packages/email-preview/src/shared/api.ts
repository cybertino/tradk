/** What the page asks the preview's server, and gets back. */

export interface EmailInfo {
  name: string;
  /** Data by name, encoded with `encodeData()`. */
  samples: Record<string, unknown>;
}

export interface MailerInfo {
  /** The transport's name, e.g. `smtp`. */
  transport: string;
  /** Whether emails can be loaded with real data: the app is known. */
  canLoad: boolean;
  emails: EmailInfo[];
}

export interface RenderRequest {
  email: string;
  /** Encoded with `encodeData()`. */
  data: unknown;
}

export interface LoadRequest {
  email: string;
  payload: unknown;
}

export interface SendRequest extends RenderRequest {
  to: string[];
}

export interface Rendered {
  to?: string | undefined;
  subject: string;
  html: string;
  text: string;
}

export interface Failure {
  error: string;
}
