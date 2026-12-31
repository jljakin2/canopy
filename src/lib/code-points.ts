// Where a quote sits in its transcript is stored in code points, which is what
// Postgres counts. JavaScript strings, and so browser selections, count UTF-16
// units, where an emoji takes two or more. Convert here and nowhere else.

/** Code points before a UTF-16 position in the text. */
export function toCodePoints(text: string, position: number): number {
  let points = 0;
  for (let at = 0; at < position && at < text.length; points++) {
    at += text.codePointAt(at)! > 0xffff ? 2 : 1;
  }
  return points;
}

/** The UTF-16 position after this many code points: where to slice a JavaScript string. */
export function toUtf16(text: string, points: number): number {
  let at = 0;
  for (; points > 0 && at < text.length; points--) {
    at += text.codePointAt(at)! > 0xffff ? 2 : 1;
  }
  return at;
}

export type Range = { startAt: number; endAt: number; text: string };

/**
 * The words between two UTF-16 positions of a transcript's body, ready for
 * keepQuote, or null when nothing but space is selected. Space at either end is
 * left out, and a position inside an emoji moves out to its edge. The positions
 * must be counted in the body itself, not in what the page drew from it.
 */
export function quoteRange(body: string, from: number, to: number): Range | null {
  let [start, end] = from < to ? [from, to] : [to, from];
  if (insidePair(body, start)) start--;
  if (insidePair(body, end)) end++;
  const chosen = body.slice(start, end);
  const text = chosen.trim();
  if (!text) return null;
  start += chosen.length - chosen.trimStart().length;
  const startAt = toCodePoints(body, start);
  return { startAt, endAt: startAt + toCodePoints(text, text.length), text };
}

function insidePair(text: string, at: number) {
  return /[\uD800-\uDBFF]/.test(text.charAt(at - 1)) && /[\uDC00-\uDFFF]/.test(text.charAt(at));
}

/**
 * A pasted body as it is stored: lines end in \n alone (a form sends \r\n), and
 * the two things Postgres cannot hold, a NUL and half an emoji, are gone. The
 * words are untouched. Call before counting any position.
 */
export function storedBody(pasted: string): string {
  return pasted.replace(/\r\n?/g, "\n").replaceAll("\0", "").toWellFormed();
}
