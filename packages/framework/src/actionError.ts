/**
 * An action's refusal that an app can expect, e.g. because there aren't enough
 * in stock. The app decides by its `code` what to respond with: there's no HTTP
 * status here, and the message is for developers.
 *
 *   throw new ActionError('NOT_ENOUGH_STOCK', `There aren't enough of "${sku}".`, { sku });
 *
 * For mistakes in the app's code, throw a plain `Error`.
 */
export class ActionError<TCode extends string = string> extends Error {
  override readonly name = 'ActionError';

  readonly code: TCode;
  /** What the app may show or react to, e.g. `{ sku }`. It may be sent to the client. */
  readonly details: Record<string, unknown>;

  constructor(
    code: TCode & Uppercase<TCode>,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(message);

    if (!/^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/.test(code)) {
      throw new Error(
        `An action error's code has to be like "NOT_ENOUGH_STOCK", not "${code}".`,
      );
    }

    this.code = code;
    this.details = details;
  }
}
