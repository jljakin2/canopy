import { quoteRange, type Range as Quote, toUtf16 } from "@/lib/code-points";

import { wholeCharacters } from "./transcript";

/** Words selected in the transcript, by their place in the stored body. */
export type Selected = Quote & {
  /** The same place counted as JavaScript does. */
  from: number;
  to: number;
};

/**
 * What is selected in the transcript now. The page holds every character of
 * the body in order, so counting the page's text up to the selection gives its
 * place in the body. "changed" when that no longer holds, because something
 * such as a translation has rewritten the page: nothing may be kept from it.
 */
export function readSelection(transcript: HTMLElement, body: string): Selected | "changed" | null {
  const selection = window.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return null;
  const chosen = selection.getRangeAt(0);
  if (!chosen.intersectsNode(transcript)) return null;

  const inside = document.createRange();
  inside.selectNodeContents(transcript);
  const before = inside.cloneRange();
  if (chosen.compareBoundaryPoints(Range.START_TO_START, inside) > 0) inside.setStart(chosen.startContainer, chosen.startOffset);
  if (chosen.compareBoundaryPoints(Range.END_TO_END, inside) < 0) inside.setEnd(chosen.endContainer, chosen.endOffset);
  before.setEnd(inside.startContainer, inside.startOffset);

  const from = before.toString().length;
  const words = inside.toString();
  if (!/[^\s\p{C}]/u.test(words)) return null;
  if (transcript.textContent !== body || body.slice(from, from + words.length) !== words) return "changed";

  const range = quoteRange(body, ...wholeCharacters(body, from, from + words.length));
  return range && { ...range, from: toUtf16(body, range.startAt), to: toUtf16(body, range.endAt) };
}

/** Where to put the panel, from the top left of `frame`: under the selection, or over it when there is no room. */
export function placeBeside(frame: HTMLElement, width: number, height: number): { top: number; left: number } {
  const rects = window.getSelection()!.getRangeAt(0).getClientRects();
  const box = frame.getBoundingClientRect();
  const first = rects[0] ?? box;
  const last = rects[rects.length - 1] ?? box;
  const gap = 8;
  const bottom = window.innerHeight - height - gap;
  const under = last.bottom + gap;
  const over = first.top - gap - height;
  const top = under <= bottom ? under : over >= 56 ? over : bottom;
  return { top: top - box.top, left: Math.max(0, Math.min(last.left - box.left, box.width - width)) };
}

/** Puts the caret at a place in the body. */
export function putCaret(transcript: HTMLElement, at: number) {
  const texts = document.createTreeWalker(transcript, NodeFilter.SHOW_TEXT);
  for (let left = at, node = texts.nextNode() as Text | null; node; node = texts.nextNode() as Text | null) {
    if (left <= node.length) {
      window.getSelection()?.collapse(node, left);
      return;
    }
    left -= node.length;
  }
}

const directions: Record<string, [direction: string, granularity: string]> = {
  ArrowLeft: ["left", "character"],
  ArrowRight: ["right", "character"],
  ArrowUp: ["backward", "line"],
  ArrowDown: ["forward", "line"],
  Home: ["backward", "lineboundary"],
  End: ["forward", "lineboundary"],
};

/** Moves the caret, or with Shift the end of the selection, as an editor would. False for any other key. */
export function moveCaret(event: Pick<KeyboardEvent, "key" | "shiftKey" | "ctrlKey" | "altKey" | "metaKey">): boolean {
  const move = directions[event.key];
  if (!move || event.metaKey) return false;
  const byWord = (event.ctrlKey || event.altKey) && move[1] === "character";
  window.getSelection()?.modify(event.shiftKey ? "extend" : "move", move[0], byWord ? "word" : move[1]);
  return true;
}

/** Where the moving end of the selection is on screen. */
export function caretBox(): DOMRect | null {
  const selection = window.getSelection();
  if (!selection?.focusNode) return null;
  const caret = document.createRange();
  caret.setStart(selection.focusNode, selection.focusOffset);
  return caret.getClientRects()[0] ?? null;
}
