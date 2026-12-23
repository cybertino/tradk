/** The characters that take one place each in SMS's own alphabet (GSM 7-bit). */
const BASIC = new Set(
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?' +
    '¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà',
);

/** Those that take two. */
const EXTENDED = new Set('\f^{}\\[~]|€');

/**
 * How many parts a text is sent in, each of which is paid for: up to 160
 * characters fit in one, or 70 if any isn't in SMS's alphabet, e.g. an emoji.
 * With several parts each has a bit less room.
 */
export function countParts(text: string): number {
  const sizes = Array.from(text, sizeInGsm);

  return sizes.includes(undefined)
    ? partsOf(
        Array.from(text, (character) => character.length),
        70,
        67,
      )
    : partsOf(sizes as number[], 160, 153);
}

function sizeInGsm(character: string): number | undefined {
  if (BASIC.has(character)) {
    return 1;
  }

  return EXTENDED.has(character) ? 2 : undefined;
}

/** No character is split between two parts. */
function partsOf(sizes: number[], single: number, several: number): number {
  const total = sizes.reduce((sum, size) => sum + size, 0);

  if (total <= single) {
    return 1;
  }

  let parts = 1;
  let used = 0;

  for (const size of sizes) {
    if (used + size > several) {
      parts++;
      used = 0;
    }

    used += size;
  }

  return parts;
}
