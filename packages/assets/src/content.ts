import { START_LENGTH } from './assetType.js';

type Content = ReadableStream<Uint8Array>;

/** The first bytes of the content, and the content with them still in it. */
export async function peek(
  content: Content,
): Promise<{ start: Uint8Array; content: Content }> {
  const reader = content.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;

  while (length < START_LENGTH) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    chunks.push(value);
    length += value.length;
  }

  return {
    start: new Uint8Array(Buffer.concat(chunks)).subarray(0, START_LENGTH),
    content: resumed(chunks, reader),
  };
}

function resumed(
  chunks: Uint8Array[],
  reader: ReadableStreamDefaultReader<Uint8Array>,
): Content {
  return new ReadableStream({
    async pull(controller) {
      const chunk = chunks.shift() ?? (await reader.read()).value;

      if (chunk) {
        controller.enqueue(chunk);
      } else {
        controller.close();
      }
    },

    cancel: (reason) => reader.cancel(reason),
  });
}

/** Counts the bytes that go through, and fails with `tooLarge()` after `max`. */
export function limited(content: Content, max: number, tooLarge: () => Error) {
  let size = 0;

  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      size += chunk.length;

      if (size > max) {
        throw tooLarge();
      }

      controller.enqueue(chunk);
    },
  });

  return { content: content.pipeThrough(counter), size: () => size };
}
