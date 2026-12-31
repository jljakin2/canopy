"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { Page, Pane, Panes } from "@/components/shell/page";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { toUtf16 } from "@/lib/code-points";
import type { Result } from "@/lib/data/types";
import { keepQuote } from "@/lib/data/writes";

import { KeepPanel } from "./keep-panel";
import { KeptList } from "./kept-list";
import { caretBox, moveCaret, placeBeside, putCaret, readSelection, type Selected } from "./selection";
import { send } from "./send";
import { type OpenSource, SourceHeading } from "./source-heading";
import { readTurns, speakersBetween } from "./transcript";
import { TranscriptText } from "./transcript-text";
import type { KeptPiece } from "./words";

type Offer = Selected & { speakers: string[]; top: number; left: number };

/** The id given to selected words while the panel has the focus and the browser no longer shows them as selected. */
const beingKept = "being-kept";

/** A transcript to read and keep words from, with what is kept beside it. */
export function Reader({ source, pieces, companies }: { source: OpenSource; pieces: KeptPiece[]; companies: string[] }) {
  const { body } = source;
  const router = useRouter();
  const helpId = useId();
  const frame = useRef<HTMLDivElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // True once the panel has been touched: losing the browser's selection then does not take the offer away.
  const held = useRef(false);
  const byKeyboard = useRef(false);
  const caretAfterKeep = useRef<number | null>(null);
  // The id each range of words is being kept under, until it is known to be kept, so that trying again keeps it once.
  const keepIds = useRef(new Map<string, string>());

  const [offer, setOffer] = useState<Offer | null>(null);
  const [selectionGone, setSelectionGone] = useState(false);
  const [caret, setCaret] = useState<{ top: number; left: number; height: number } | null>(null);
  // Names put right by hand, by what the transcript calls them, so that "Speaker 1" is corrected once.
  const [names, setNames] = useState<Record<string, string>>({});
  const [listOpen, setListOpen] = useState(false);
  const chosen = useSyncExternalStore(onPlaceChange, placeInAddress, () => "");

  const turns = useMemo(() => readTurns(body), [body]);
  const kept = useMemo(
    () => pieces.map(({ id, startAt, endAt }) => ({ id, from: toUtf16(body, startAt), to: toUtf16(body, endAt) })),
    [body, pieces],
  );
  const marked = useMemo(
    () => (offer && selectionGone ? [...kept, { id: beingKept, from: offer.from, to: offer.to }] : kept),
    [kept, offer, selectionGone],
  );

  function look() {
    const found = readSelection(transcript.current!, body);
    if (found === "changed") {
      setOffer(null);
      toast.add({
        type: "error",
        title: "These words can't be kept",
        description: "Something has changed the text on this page, perhaps a translation. Turn it off and reload.",
      });
    } else if (found) {
      held.current = false;
      setSelectionGone(false);
      const speakers = speakersBetween(body, turns, found.from, found.to);
      setOffer({ ...found, speakers, ...placeBeside(frame.current!, 384, speakers.length > 1 ? 280 : 110) });
    } else if (held.current) {
      setSelectionGone(true);
    } else {
      setOffer(null);
    }
  }
  const latestLook = useRef(look);
  const latestShowCaret = useRef(showCaret);
  const latestOffer = useRef(offer);
  useEffect(() => {
    latestLook.current = look;
    latestShowCaret.current = showCaret;
    latestOffer.current = offer;
  });

  useEffect(() => {
    let timer: number | undefined;
    let dragging = false;
    const soon = () => {
      window.clearTimeout(timer);
      if (!dragging) timer = window.setTimeout(() => latestLook.current(), 150);
    };
    const down = (event: PointerEvent) => {
      const target = event.target as Node;
      held.current = Boolean(panel.current?.contains(target));
      byKeyboard.current = false;
      setCaret(null);
      dragging = event.pointerType === "mouse" && !held.current;
    };
    const up = () => {
      dragging = false;
      soon();
    };
    document.addEventListener("selectionchange", soon);
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("selectionchange", soon);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
      setOffer(null);
      setCaret(null);
      setListOpen(false);
    };
  }, []);

  // A link to a quote opens at its words, and again once the serif has loaded and the lines have settled.
  useEffect(() => {
    let left = false;
    const open = () => !left && scrollToWords(transcript.current!, placeInAddress());
    open();
    void document.fonts.ready.then(open);
    window.addEventListener("hashchange", open);
    return () => {
      left = true;
      window.removeEventListener("hashchange", open);
    };
  }, []);

  useEffect(() => {
    if (caretAfterKeep.current === null || document.activeElement !== transcript.current) return;
    putCaret(transcript.current!, caretAfterKeep.current);
    caretAfterKeep.current = null;
    if (byKeyboard.current) latestShowCaret.current();
  }, [pieces]);

  function letGo() {
    held.current = false;
    window.getSelection()?.removeAllRanges();
    // Someone on the keyboard goes on from where the selection ended.
    if (byKeyboard.current && offer) putCaret(transcript.current!, offer.to);
    if (panel.current?.contains(document.activeElement)) transcript.current?.focus({ preventScroll: true });
    if (byKeyboard.current) showCaret();
    setOffer(null);
    setSelectionGone(false);
  }

  async function keep(offered: Offer, speaker: string): Promise<Result<unknown>> {
    const now = readSelection(transcript.current!, body);
    if (now === "changed" || (now && (now.from !== offered.from || now.to !== offered.to))) {
      look();
      return { ok: false, error: "The selection has changed. Look at it and keep it again." };
    }
    const { startAt, endAt, text } = offered;
    const stillOffered = () => latestOffer.current?.from === offered.from && latestOffer.current.to === offered.to;
    const range = `${startAt}-${endAt}`;
    const id = keepIds.current.get(range) ?? crypto.randomUUID();
    keepIds.current.set(range, id);
    let answered = false;
    const result = await send(async () => {
      const answer = await keepQuote({ id, sourceId: source.id, startAt, endAt, text, speaker });
      answered = true;
      return answer;
    });
    if (result.ok) {
      keepIds.current.delete(range);
      caretAfterKeep.current = offered.to;
      choosePlace(result.value);
      if (stillOffered()) letGo();
      return result;
    }
    // The panel says why, unless the person has moved on from it.
    if (!stillOffered()) toast.add({ type: "error", title: "Your quote wasn’t kept", description: result.error });
    if (answered) {
      // Another tab may have kept or deleted something since. Never without a
      // connection: a refresh that fails takes the whole page away.
      router.refresh();
    }
    return result;
  }

  function choose(pieceId: string) {
    setListOpen(false);
    choosePlace(pieceId);
    scrollToWords(transcript.current!, pieceId);
  }

  function showCaret() {
    const box = caretBox();
    const selection = window.getSelection();
    if (!box || !frame.current) return;
    const scroller = scrollerOf(frame.current);
    const seen = scroller.getBoundingClientRect();
    const margin = 72;
    if (box.top < seen.top + margin) scroller.scrollBy(0, box.top - seen.top - margin);
    if (box.bottom > seen.bottom - margin) scroller.scrollBy(0, box.bottom - seen.bottom + margin);
    const moved = caretBox() ?? box;
    const from = frame.current.getBoundingClientRect();
    setCaret(selection?.isCollapsed ? { top: moved.top - from.top, left: moved.left - from.left, height: moved.height } : null);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape" && offer) {
      event.preventDefault();
      letGo();
    } else if (event.key === "Enter" && offer) {
      event.preventDefault();
      panel.current?.querySelector("form")?.requestSubmit();
    } else if ((byKeyboard.current || event.shiftKey) && moveCaret(event)) {
      event.preventDefault();
      showCaret();
    }
  }

  const same = offer && pieces.find(({ startAt, endAt }) => startAt === offer.startAt && endAt === offer.endAt);
  // Names that together pass what a speaker's name can hold are left to the person.
  const joined = offer?.speakers.join(", ") ?? "";
  const suggested = joined.length > 200 ? "" : joined;
  // With nobody to correct, a name typed for one quote says nothing about the next.
  const correcting = suggested || `${offer?.from}-${offer?.to}`;
  const speaker = names[correcting] ?? suggested;

  return (
    <Page
      title={source.title}
      titleInBar={false}
      parent={{ href: "/interviews", label: "Interviews and notes" }}
      actions={
        <Sheet open={listOpen} onOpenChange={setListOpen}>
          <SheetTrigger render={<Button variant="outline" className="h-11 md:h-8 lg:hidden" />}>Kept ({pieces.length})</SheetTrigger>
          <SheetContent side="bottom" className="max-h-[80svh] gap-0">
            <SheetHeader>
              <SheetTitle>Kept</SheetTitle>
            </SheetHeader>
            <div className="min-h-0 overflow-y-auto border-t">
              <KeptList pieces={pieces} chosen={chosen} onChoose={choose} />
            </div>
          </SheetContent>
        </Sheet>
      }
    >
      <Panes>
        <Pane as="main" label="Transcript">
          <div className="@container mx-auto flex w-full max-w-3xl flex-col gap-step-5 p-step-4 max-lg:pb-60 md:p-step-5 lg:pb-40">
            <SourceHeading source={source} pieces={pieces} companies={companies} />
            <div ref={frame} className="group relative">
              <div
                ref={transcript}
                data-transcript
                // A browser's translation would put other words on the page than the ones stored.
                translate="no"
                role="document"
                aria-label="Transcript"
                aria-describedby={helpId}
                tabIndex={0}
                onKeyDown={onKeyDown}
                onFocus={(event) => {
                  if (!event.currentTarget.matches(":focus-visible")) return;
                  byKeyboard.current = true;
                  if (!event.currentTarget.contains(window.getSelection()?.focusNode ?? null)) {
                    putCaret(event.currentTarget, firstInView(event.currentTarget, turns));
                  }
                  showCaret();
                }}
                onBlur={() => setCaret(null)}
                onClick={(event) => {
                  if (!window.getSelection()?.isCollapsed) return;
                  const ids = (event.target as HTMLElement).closest<HTMLElement>("mark")?.dataset.pieces?.split(" ");
                  const id = ids?.findLast((piece) => piece !== beingKept);
                  if (!id) return;
                  choosePlace(id);
                  list.current?.querySelector(`[data-kept="${id}"]`)?.scrollIntoView({ block: "nearest" });
                }}
                className="flex flex-col gap-step-4 outline-none"
              >
                <TranscriptText body={body} turns={turns} kept={marked} chosen={selectionGone ? beingKept : chosen} />
              </div>
              {/* Takes no room: coming and going, it would move Keep from under the pointer. */}
              <div className="pointer-events-none invisible sticky bottom-0 z-10 h-0 group-has-[[data-transcript]:focus-visible]:visible">
                <p id={helpId} className="absolute inset-x-0 bottom-0 border-t bg-background py-step-2 text-ui text-pretty text-muted-foreground">
                  Arrow keys move through the words. Hold Shift to select, then press Enter to keep.
                </p>
              </div>
              {caret && <span aria-hidden="true" className="pointer-events-none absolute w-0.5 bg-foreground" style={caret} />}
              {offer && (
                <div
                  ref={panel}
                  style={{ "--at-top": `${offer.top}px`, "--at-left": `${offer.left}px` } as React.CSSProperties}
                  className="fixed inset-x-0 bottom-0 z-20 lg:absolute lg:inset-x-auto lg:top-(--at-top) lg:bottom-auto lg:inset-s-(--at-left) lg:w-96"
                  onFocus={() => {
                    held.current = true;
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== "Escape") return;
                    letGo();
                  }}
                >
                  {same ? (
                    <p className="rounded-t-xl bg-popover p-step-3 text-ui text-pretty text-popover-foreground shadow-lg ring-1 ring-foreground/10 lg:rounded-xl">
                      You have already kept these words.
                    </p>
                  ) : (
                    <KeepPanel
                      key={`${offer.from}-${offer.to}`}
                      words={offer.text}
                      speakers={offer.speakers}
                      speaker={speaker}
                      onSpeakerChange={(name) => setNames((before) => ({ ...before, [correcting]: name }))}
                      onKeep={() => keep(offer, speaker)}
                    />
                  )}
                </div>
              )}
              <p role="status" className="sr-only">
                {offer && !same && "Words selected. Press Enter to keep them."}
              </p>
            </div>
          </div>
        </Pane>
        <Pane as="side" label="Kept" className="max-lg:hidden">
          <div ref={list}>
            <h2 className="border-b px-step-4 py-step-3 text-ui font-medium">Kept{pieces.length > 0 && ` (${pieces.length})`}</h2>
            <KeptList pieces={pieces} chosen={chosen} onChoose={choose} />
          </div>
        </Pane>
      </Panes>
    </Page>
  );
}

// The chosen quote is the one the address names, so that the address can be copied.

const placeChanged = "canopy:place-changed";

function onPlaceChange(listener: () => void) {
  window.addEventListener("hashchange", listener);
  window.addEventListener(placeChanged, listener);
  return () => {
    window.removeEventListener("hashchange", listener);
    window.removeEventListener(placeChanged, listener);
  };
}

const placeInAddress = () => window.location.hash.slice(1);

function choosePlace(pieceId: string) {
  window.history.replaceState(null, "", `#${pieceId}`);
  window.dispatchEvent(new Event(placeChanged));
}

function scrollToWords(transcript: HTMLElement, pieceId: string) {
  const words = pieceId && transcript.querySelector(`mark[data-pieces~="${CSS.escape(pieceId)}"]`);
  if (!words) return;
  const tall = words.getBoundingClientRect().height > window.innerHeight / 2;
  words.scrollIntoView({ block: tall ? "start" : "center" });
}

function scrollerOf(element: HTMLElement): HTMLElement {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight) return parent;
  }
  return document.documentElement;
}

/** The start of the first paragraph on screen. */
function firstInView(transcript: HTMLElement, turns: { wordsFrom: number }[]): number {
  const top = Math.max(0, scrollerOf(transcript).getBoundingClientRect().top);
  const paragraphs = [...transcript.children].filter((child) => child.tagName === "DIV");
  const first = paragraphs.findIndex((paragraph) => paragraph.getBoundingClientRect().top >= top);
  return turns.at(first)?.wordsFrom ?? 0;
}
