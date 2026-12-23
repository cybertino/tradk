/** An email that's ready to be sent. */
export interface EmailMessage {
  /**
   * The same on each attempt, for a service that ignores a message it already
   * had: an email can be sent more than once otherwise.
   */
  id: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  /** For clients that don't show HTML. */
  text: string;
}

/** What a service says about an email that it accepted. */
export interface EmailReceipt {
  /** Its own id of the email, which it uses later, e.g. to tell that it was delivered. */
  providerId?: string;
}

/**
 * How emails leave the app: SMTP, or a service like SES. Each is a package of
 * its own, which anyone can write.
 */
export interface EmailTransport {
  /** For people, e.g. `smtp`. */
  readonly name: string;
  /** Fails if the email wasn't accepted, so that it's tried again. */
  send(message: EmailMessage): Promise<EmailReceipt | void>;
}
