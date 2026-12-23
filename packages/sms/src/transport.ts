/** An SMS that's ready to be sent. */
export interface SmsMessage {
  /**
   * The same on each attempt, for a provider that ignores a message it already
   * had: an SMS can be sent more than once otherwise.
   */
  id: string;
  /** With the country's code: `+61412345678`. */
  to: string;
  /** A registered name or a number. Without it the provider chooses. */
  from: string | undefined;
  text: string;
}

/** What a provider says about an SMS that it accepted. */
export interface SmsReceipt {
  /** Its own id of the SMS, which it uses later, e.g. to tell that it was delivered. */
  providerId?: string;
  /** It was only checked, and nobody gets it: it doesn't count as sent. */
  dryRun?: boolean;
}

/**
 * How SMS leave the app. Each provider is a package of its own, which anyone
 * can write.
 */
export interface SmsTransport {
  /** For people, e.g. `aws`. */
  readonly name: string;
  /** Fails if the SMS wasn't accepted, so that it's tried again. */
  send(message: SmsMessage): Promise<SmsReceipt | void>;
}
