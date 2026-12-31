// Reading a pasted transcript for display: who speaks and when, as far as the
// text says. Every position is a UTF-16 position in the stored body, and the
// turns only point into it: nothing here changes or copies a word.

/** One paragraph of a transcript, with the label before it when it has one. */
export type Turn = {
  /** Where the label starts, or the words when there is no label. */
  from: number;
  /** Where the speaker's name is inside the label. */
  name: { from: number; to: number } | null;
  wordsFrom: number;
  wordsTo: number;
  /** Who is speaking, from this label or the last one before it. */
  speaker: string | null;
};

const time = String.raw`\d{1,3}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?`;
const bracketed = String.raw`[\[(]${time}[\])]`;
const stamp = String.raw`(?:${bracketed}|${time})`;
const name = String.raw`(?<name>[\p{L}\p{Extended_Pictographic}][^:：\n\[\]]{0,59}?)`;

const form = (pattern: string) => new RegExp(String.raw`^\s*${pattern}`, "du");

// "Dana (00:12): …" can only be a label. The rest could open an ordinary
// sentence, so they count when the name is written like one or comes twice. A
// label missed puts words in the wrong mouth, so doubt goes to the label.
const certain = [form(String.raw`${name}\s*${bracketed}\s*[:：]\s*`)];
const likely = [
  form(String.raw`${stamp}\s*[|–—-]?\s*${name}[:：](?:\s+|$)`),
  form(String.raw`${name}[:：](?:\s+|$)`),
  form(String.raw`${name}\s*${bracketed}(?:\s+|$)`),
  form(String.raw`${name}\s*[|–—-]?\s*${time}\s*$`),
  form(String.raw`${stamp}\s*[|–—-]?\s*${name}\s*$`),
];
const timeAlone = form(String.raw`(?:${time}\s*-->\s*${time}|${stamp})\s*$|^\s*${bracketed}\s+`);

// A label is short. A whole call pasted as one line is not searched for one.
const labelReach = 160;

type Label = { name: { from: number; to: number } | null; end: number };

function match(line: string, forms: RegExp[]): Label | null {
  const start = line.length > labelReach ? `${line.slice(0, labelReach)}…` : line;
  for (const pattern of forms) {
    const found = pattern.exec(start);
    const at = found?.indices?.groups?.name;
    if (found && at) return { name: { from: at[0], to: at[1] }, end: found[0].length };
    if (found) return { name: null, end: found[0].length };
  }
  return null;
}

/** A few words, each with a capital or from a script that has none, and the small words inside names. */
const looksLikeName = (text: string) =>
  /^[^\p{Ll}\s]\S*(?:\s+(?:van|von|der|den|de|da|di|dos|du|la|le|al|el|bin|ibn|and|[^\p{Ll}\s]\S*)){0,4}\s*$/u.test(text);
const isShort = (text: string) => text.trim().split(/\s+/).length <= 5;

export function readTurns(body: string): Turn[] {
  const lines = body.split("\n");
  const seen = new Map<string, number>();
  for (const line of lines) {
    const label = match(line, [...certain, ...likely]);
    if (!label?.name) continue;
    const who = line.slice(label.name.from, label.name.to);
    seen.set(who, (seen.get(who) ?? 0) + 1);
  }
  const isSpeaker = (line: string, label: Label | null) => {
    const who = label?.name && line.slice(label.name.from, label.name.to);
    return Boolean(who && (looksLikeName(who) || (isShort(who) && seen.get(who)! > 1)));
  };

  const turns: Turn[] = [];
  let open: Turn | null = null;
  let speaker: string | null = null;
  let at = 0;
  for (const line of lines) {
    const sure = match(line, certain);
    const maybe = sure ? null : match(line, likely);
    const label = sure ?? (isSpeaker(line, maybe) ? maybe : match(line, [timeAlone]));
    if (label) {
      if (label.name) speaker = line.slice(label.name.from, label.name.to);
      open = {
        from: at,
        name: label.name && { from: at + label.name.from, to: at + label.name.to },
        wordsFrom: at + label.end,
        wordsTo: at + line.length,
        speaker,
      };
      turns.push(open);
    } else if (!line.trim()) {
      // A blank line ends a paragraph, unless a label still waits for its words.
      if (open && open.wordsTo > open.wordsFrom) open = null;
    } else if (open) {
      if (open.wordsTo === open.wordsFrom) open.wordsFrom = at;
      open.wordsTo = at + line.length;
    } else {
      open = { from: at, name: null, wordsFrom: at, wordsTo: at + line.length, speaker };
      turns.push(open);
    }
    at += line.length + 1;
  }
  return turns;
}

/** Who speaks between two positions, in order, by the words they say and not by a label caught on the way. */
export function speakersBetween(body: string, turns: Turn[], from: number, to: number): string[] {
  const touched = turns.filter((turn) => turn.from < to && turn.wordsTo > from);
  const spoken = touched.filter((turn) => body.slice(Math.max(turn.wordsFrom, from), Math.min(turn.wordsTo, to)).trim());
  const names = (spoken.length > 0 ? spoken : touched).map((turn) => turn.speaker);
  return [...new Set(names.filter((who) => who !== null))];
}

export type QuotedTurn = { from: number; name: { from: number; to: number } | null; wordsFrom: number; to: number };

/**
 * The turns inside a kept quote, from its own text and who it says spoke. Here
 * doubt goes to the words: a label counts only when the name in it is one of
 * those speakers, or when its form can be nothing else. `first` is who speaks
 * before the first label, when that is known.
 */
export function readQuotedTurns(text: string, speaker: string | null): { turns: QuotedTurn[]; first: string | null } {
  const said = `, ${speaker ?? ""}, `;
  const turns: QuotedTurn[] = [];
  let at = 0;
  for (const line of text.split("\n")) {
    const sure = match(line, certain);
    const label = sure ?? match(line, likely);
    const who = label?.name && line.slice(label.name.from, label.name.to);
    // The first line can start in the middle of what someone said, where only its own speaker's name is a label.
    const listed = who && (at === 0 ? said.startsWith(`, ${who}, `) : said.includes(`, ${who}, `));
    const known = listed || (sure && who && looksLikeName(who)) ? label : at > 0 ? match(line, [timeAlone]) : null;
    if (known || at === 0) {
      const name = known?.name ? { from: at + known.name.from, to: at + known.name.to } : null;
      turns.push({ from: at, name, wordsFrom: at + (known?.end ?? 0), to: text.length });
    }
    at += line.length + 1;
  }
  turns.forEach((turn, index) => {
    turn.to = turns[index + 1]?.from ?? text.length;
    // The words can start on the line under their label.
    while (turn.wordsFrom < turn.to && !text[turn.wordsFrom].trim()) turn.wordsFrom++;
  });

  const next = turns.find(({ name }) => name)?.name;
  const before = next && turns[0].wordsFrom === 0 ? said.indexOf(`, ${text.slice(next.from, next.to)}, `) : -1;
  return { turns, first: before > 0 ? said.slice(2, before) : null };
}

export type Placed = { id: string; from: number; to: number };
export type Run = { from: number; to: number; ids: string[] };

/** Cuts a stretch of the body wherever a kept quote starts or ends, so that overlapping ones can both be marked. */
export function cut(from: number, to: number, kept: Placed[]): Run[] {
  const inside = kept.filter((piece) => piece.from < to && piece.to > from);
  const edges = [from, to, ...inside.flatMap((piece) => [piece.from, piece.to])]
    .filter((edge) => edge >= from && edge <= to)
    .sort((a, b) => a - b);
  return edges.slice(1).flatMap((end, index) => {
    const start = edges[index];
    if (start === end) return [];
    return [{ from: start, to: end, ids: inside.filter((piece) => piece.from < end && piece.to > start).map(({ id }) => id) }];
  });
}

/** Moves both ends out to whole characters as a reader sees them: a family emoji, an e with its accent. */
export function wholeCharacters(body: string, from: number, to: number): [number, number] {
  const characters = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(body);
  const first = characters.containing(from);
  const last = characters.containing(to);
  return [first?.index ?? from, last && last.index < to ? last.index + last.segment.length : to];
}
