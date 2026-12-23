import { currentExecution, type ActionContext } from './context.js';
import { handleNow } from './transaction.js';

declare const payloadType: unique symbol;

/** Something that happened in the core, which plugins and the app can react to. */
export interface Event<TPayload = any> {
  readonly [payloadType]?: TPayload;
}

export type EventPayload<E> = E extends Event<infer P> ? P : never;

/** Reacts to an event, in the transaction of the action that emitted it, if one did. */
export type EventHandler<E = Event> = (
  context: ActionContext,
  payload: EventPayload<E>,
) => Promise<void> | void;

/** Events emitted in a transaction, which its handlers haven't handled yet. */
export type PendingEvents = { event: Event; payload: unknown }[];

/**
 * Defines an event of a core, which it lists in `defineCore({ events })`:
 *
 *   export const orderPlaced = defineEvent<{ orderId: string }>();
 */
export function defineEvent<TPayload>(): Event<TPayload> {
  return {};
}

/**
 * Emits an event, anywhere in a context:
 *
 *   await emit(orderPlaced, { orderId: order.id });
 *
 * In an action, its handlers run when the action (or the one that called it)
 * is done, before its transaction is saved. If the action fails afterwards,
 * the event didn't happen: they don't run.
 *
 * Anywhere else, they have run when `emit()` resolves, each in a transaction
 * of its own. A handler that fails is logged either way, not thrown.
 */
export async function emit<E extends Event>(
  event: E,
  payload: EventPayload<E>,
): Promise<void> {
  const execution = currentExecution();

  if (execution.events) {
    execution.events.push({ event, payload });

    return;
  }

  await handleNow(execution, event, payload);
}
