/** An encoded word can have 75 characters: 45 bytes are 60 in Base64, and `=?UTF-8?B??=` has 12. */
const WORD_BYTES = 45;

/**
 * SES only takes ASCII in addresses, so the name in `Café <orders@example.com>`
 * is encoded as emails have it (RFC 2047).
 */
export function encodeName(address: string): string {
  const [, name, email] = /^\s*"?(.*?)"?\s*<([^<>]+)>\s*$/.exec(address) ?? [];

  if (!name || !email || isAscii(name)) {
    return address;
  }

  const words = wordsOf(name).map(
    (word) => `=?UTF-8?B?${Buffer.from(word).toString('base64')}?=`,
  );

  return `${words.join(' ')} <${email}>`;
}

function isAscii(text: string): boolean {
  return Buffer.byteLength(text) === text.length;
}

/** Parts that are short enough. No character is in two of them. */
function wordsOf(name: string): string[] {
  const words = [''];

  for (const character of name) {
    const longer = words.at(-1)! + character;

    if (Buffer.byteLength(longer) > WORD_BYTES) {
      words.push(character);
    } else {
      words[words.length - 1] = longer;
    }
  }

  return words;
}
