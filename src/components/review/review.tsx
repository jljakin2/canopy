"use client";

import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { answerWhat, readBelieved } from "@/lib/review/actions";
import type { MindChange as Change, QueuePiece, ReviewData } from "@/lib/review/queries";
import { Evidence } from "@/components/evidence/quote";
import { EmptyState, Page, Pane, Panes } from "@/components/shell/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { PrincipleBasis, What } from "@/lib/data/types";
import { cn } from "@/lib/utils";

import { Believed, letters } from "./believed";
import { FinishedPiece, RecentChanges } from "./finished";
import { MindChange } from "./mind-change";
import { placeNames } from "./place-label";
import { KeyHint } from "./question";
import { type Answered, BeforeQuestion, BehindQuestion, NowQuestion, WhatQuestion, WhoseQuestion } from "./questions";
import { Queue } from "./queue";
import { clearDraft, useDraft } from "./use-draft";
import { isTyping, useChoiceKeys, useKeys, useWide } from "./use-keys";
import { useLoaded } from "./use-loaded";

type Asking = "what" | "whose" | "behind" | "before" | "now" | "finished";

/** The question a piece waits on. */
function questionOf(piece: QueuePiece): Asking {
  if (!piece.what) return "what";
  if (piece.stage === "done" || piece.what === "opinion" || piece.what === "compliment") return "finished";
  if (piece.what === "request") return "behind";
  if (!piece.icp_id) return "whose";
  return piece.before ? "now" : "before";
}

const names: Record<What, string> = {
  happened: "Something that happened",
  request: "A request",
  opinion: "An opinion",
  compliment: "A compliment",
};

/** Puts a piece in the address. The list is already here, so the server is not asked. */
function point(list: ReviewData["list"], pieceId: string) {
  window.history.replaceState(null, "", `/review?${new URLSearchParams({ list, piece: pieceId })}`);
}

/** What changed, held on screen after the piece itself is finished. */
type Payoff = Pick<Change, "before" | "now" | "effect" | "principle" | "wording"> & {
  piece: QueuePiece;
  basis?: { before: PrincipleBasis | null; after: PrincipleBasis };
};

export function Review({ data }: { data: ReviewData }) {
  const router = useRouter();
  const asked = useSearchParams().get("piece");
  const [held, setHeld] = useState<QueuePiece | null>(null);
  const [payoff, setPayoff] = useState<Payoff | null>(null);
  const [changing, setChanging] = useState<{ pieceId: string; question: "what" | "whose" } | null>(null);
  // How the reader got to what is on screen: focus follows an answer, not a look around.
  const [answered, setAnswered] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const article = useRef<HTMLElement>(null);
  const wide = useWide();

  const { list, counts, spine } = data;
  const draftKey = (pieceId: string) => `${data.userId}:${pieceId}`;
  const known = [...data.pieces, data.opened, held];
  // Finished opens on a piece that is done: while one that can be answered again is in view, the server holds the others back.
  const first = (list === "finished" && data.pieces.find(({ stage }) => stage === "done")) || data.pieces[0];
  const current = asked ? (known.find((piece) => piece?.id === asked) ?? null) : (first ?? null);
  const notFound = asked !== null && !current;
  // A piece keeps its place in the queue until the reader moves on from it.
  const rows =
    current && !data.pieces.some(({ id }) => id === current.id)
      ? list === "finished"
        ? [current, ...data.pieces]
        : [...data.pieces, current].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
      : data.pieces;
  const position = current ? rows.findIndex(({ id }) => id === current.id) : -1;

  const [draft, change] = useDraft(draftKey(current?.id ?? "none"));
  const shownPayoff = payoff && payoff.piece.id === current?.id ? payoff : null;
  const waitsOn = current && questionOf(current);
  const editing = waitsOn !== "finished" && changing?.pieceId === current?.id ? changing?.question : undefined;
  const asking = shownPayoff ? null : (editing ?? waitsOn);
  const believedId = asking === "now" ? current!.id : null;
  const believed = useLoaded(believedId, readBelieved, [current?.icp_id, current?.person_id, current?.step_id].join());
  const choosing = draft.effect === "supports" || draft.effect === "contradicts";

  function show(piece: QueuePiece | null, { afterAnswer = false } = {}) {
    setPayoff(null);
    setChanging(null);
    setListOpen(false);
    setAnswered(afterAnswer);
    if (!piece) return router.push("/review");
    setHeld(piece);
    point(list, piece.id);
  }


  function next() {
    show(rows[position + 1] ?? rows[position - 1] ?? null, { afterAnswer: true });
  }

  function step(by: 1 | -1) {
    const piece = rows[position + by];
    if (piece) show(piece);
  }

  // The address always names the piece in view, so it stays there when an answer takes it off the list.
  const unnamed = asked ? undefined : current?.id;
  useEffect(() => {
    if (unnamed) point(list, unnamed);
  }, [unnamed, list]);

  // A save can come back after the reader has moved on. It must not move them again.
  const inView = useRef(current?.id);
  useEffect(() => {
    inView.current = current?.id;
    article.current?.scrollIntoView({ block: "start" });
    article.current?.focus({ preventScroll: true });
  }, [current?.id]);

  useKeys((event) => {
    if (event.key === "Escape" && isTyping(event.target) && event.target instanceof HTMLTextAreaElement) {
      event.target.blur();
      return;
    }
    if (event.key === "Enter" && shownPayoff && !(event.target instanceof Element && event.target.closest("a, button"))) {
      event.preventDefault();
      next();
    }
  });
  useChoiceKeys({ j: () => step(1), k: () => step(-1) });
  useChoiceKeys(
    choosing && believed.state === "loaded"
      ? Object.fromEntries(
          believed.value.map(({ principle }, index) => [letters[index], () => change({ principleId: principle.id })]),
        )
      : {},
  );

  function moveOn(from: QueuePiece) {
    if (inView.current === from.id) next();
  }

  /** The same piece, on to its next question. */
  function stay(piece: QueuePiece) {
    if (inView.current !== piece.id) return;
    setChanging(null);
    setAnswered(true);
  }

  function onWhat(piece: QueuePiece, what: What) {
    if (what === "happened" || what === "request") return stay(piece);
    clearDraft(draftKey(piece.id));
    // After the last one there is only what the thinking has changed, which must not be seen before
    // this can no longer be undone. So it stays in view, with its own way to answer again.
    if (rows.length === 1) {
      stay(piece);
      return article.current?.focus({ preventScroll: true });
    }
    const kept = toast.add({
      title: what === "opinion" ? "Kept as an opinion" : "Kept as a compliment",
      actionProps: {
        children: "Undo",
        onClick: () => {
          toast.close(kept);
          void undoWhat(piece);
        },
      },
    });
    moveOn(piece);
  }

  async function undoWhat(piece: QueuePiece) {
    const undone = await answerWhat(piece.id, null).catch(() => null);
    if (undone?.ok) {
      show({ ...piece, what: null, stage: "what" });
      // What is on the page may be finished pieces. It is waiting again, and opens among those that wait.
      if (list === "finished") router.replace(`/review?piece=${piece.id}`);
    }
    else toast.add({ type: "error", title: "That wasn't undone", description: "Open it under Finished and try again." });
  }

  function onAnswered(piece: QueuePiece, { now, answer, before, after }: Answered) {
    clearDraft(draftKey(piece.id));
    if (inView.current !== piece.id) return;
    const reword = "reword" in answer ? answer.reword : undefined;
    setPayoff({
      piece,
      before: piece.before!.text,
      now,
      effect: answer.effect,
      principle: after && { id: after.id, statement: after.statement },
      wording: reword ? { before: reword.seen, after: reword.statement } : null,
      basis: after ? { before, after } : undefined,
    });
  }

  if (!current && !notFound && list === "waiting") {
    const nothing = spine.length === 0 ? "icp" : !data.hasSources ? "source" : counts.finished + counts.requests + counts.ask === 0 ? "piece" : null;
    if (nothing) return <Start missing={nothing} />;
  }

  const quiet = asking === "before";
  const third = asking === "before" || asking === "now";
  // Where there is room for all three regions the last one is always there, so the words stay still.
  const side = third || (current !== null && asking !== "finished");

  return (
    <Page
      title="Review"
      actions={
        <>
          <Button
            variant="ghost"
            size="tap"
            className="lg:hidden"
            aria-expanded={listOpen}
            onClick={() => setListOpen(!listOpen)}
          >
            {listOpen ? "Close list" : "List"}
          </Button>
          {current && (
            <>
              <span className="text-ui text-muted-foreground tabular-nums">
                {position + 1} of {rows.length}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="max-md:size-11"
                aria-label="Previous piece"
                aria-keyshortcuts="k"
                disabled={position <= 0}
                onClick={() => step(-1)}
              >
                <ChevronUpIcon aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="max-md:size-11"
                aria-label="Next piece"
                aria-keyshortcuts="j"
                disabled={position >= rows.length - 1}
                onClick={() => step(1)}
              >
                <ChevronDownIcon aria-hidden="true" />
              </Button>
            </>
          )}
        </>
      }
    >
      <Panes>
        <Pane
          as="list"
          label="Pieces"
          className={cn(
            // Narrower than this there is no room for three regions, and the third question needs the other two.
            third && "lg:hidden min-[112.5rem]:block",
            // Nothing else is in view while someone says what they believed. The space stays, so the words don't move.
            quiet && "min-[112.5rem]:invisible",
            current && !listOpen && "max-lg:hidden",
          )}
        >
          <Queue
            list={list}
            counts={counts}
            pieces={rows}
            currentId={current?.id}
            finishedId={shownPayoff?.piece.id}
            onSelect={(id) => show(rows.find((piece) => piece.id === id)!)}
          />
        </Pane>

        <Pane as="main" label="Piece" className={cn(listOpen && "max-lg:hidden")}>
          {notFound && (
            <EmptyState
              title="This piece is not here"
              action={
                <Link href="/review" className={buttonVariants()}>
                  Open what is waiting
                </Link>
              }
            >
              It may have been deleted with its interview.
            </EmptyState>
          )}
          {!current && !notFound && (list === "waiting" ? <RecentChanges changes={data.recent} counts={counts} /> : null)}
          {current && (
            <article
              ref={article}
              key={current.id}
              tabIndex={-1}
              className="mx-auto flex w-full max-w-3xl flex-col gap-step-6 px-step-4 py-step-5 outline-none md:px-step-6 lg:py-step-7"
            >
              <header className="flex flex-col gap-step-4">
                <Evidence
                  size={shownPayoff ? "row" : "lead"}
                  kind={current.kind}
                  text={current.text}
                  speaker={current.speaker}
                  account={current.account_name}
                  happenedOn={current.happened_on}
                  source={{ id: current.source_id, title: current.source_title }}
                  pieceId={current.id}
                />
                {current.request && (
                  <section className="flex flex-col gap-step-2 border-s ps-step-4">
                    <h2 className="text-ui text-muted-foreground">Behind this request</h2>
                    <Evidence kind={current.request.kind} text={current.request.text} />
                    {current.shown_by && <p className="text-ui wrap-anywhere">What showed it: {current.shown_by}</p>}
                  </section>
                )}
                {current.what && editing !== "what" && !shownPayoff && (
                  <Answers
                    piece={current}
                    place={placeNames(spine, { icpId: current.icp_id, personId: current.person_id, stepId: current.step_id })}
                    canChange={asking !== "finished"}
                    onChange={(question) => {
                      setAnswered(true);
                      setChanging({ pieceId: current.id, question });
                    }}
                  />
                )}
              </header>

              {shownPayoff && (
                <>
                  <MindChange {...shownPayoff} arriving />
                  <div>
                    <Button size="tap" onClick={next}>
                      {rows.length > 1 ? "Next piece" : "Done"}
                      <KeyHint>↵</KeyHint>
                    </Button>
                  </div>
                </>
              )}
              {asking === "what" && (
                <WhatQuestion
                  key="what"
                  piece={current}
                  draft={draft}
                  change={change}
                  focus={answered}
                  onSaved={(what) => onWhat(current, what)}
                />
              )}
              {asking === "behind" && (
                <BehindQuestion
                  piece={current}
                  draft={draft}
                  change={change}
                  focus={answered}
                  onLeave={next}
                  onSaved={(newPieceId) => {
                    clearDraft(draftKey(current.id));
                    const written = toast.add({
                      title: "What happened is waiting for review",
                      actionProps: {
                        children: "Open it",
                        onClick: () => {
                          toast.close(written);
                          router.push(`/review?piece=${newPieceId}`);
                        },
                      },
                    });
                    moveOn(current);
                  }}
                />
              )}
              {asking === "whose" && (
                <WhoseQuestion
                  piece={current}
                  draft={draft}
                  change={change}
                  focus={answered}
                  spine={spine}
                  suggested={data.accountIcps[current.account_id ?? ""] ?? (spine.length === 1 ? spine[0].id : null)}
                  onPlaced={() => stay(current)}
                  onParked={() => {
                    change({ asking: undefined });
                    toast.add({ title: "Kept under To ask" });
                    moveOn(current);
                  }}
                />
              )}
              {asking === "before" && (
                <BeforeQuestion
                  piece={current}
                  draft={draft}
                  change={change}
                  focus={answered}
                  onSaved={() => {
                    change({ before: undefined });
                    stay(current);
                  }}
                  onRefused={() => router.refresh()}
                />
              )}
              {asking === "now" && (
                <NowQuestion
                  piece={current}
                  belief={current.before!}
                  draft={draft}
                  change={change}
                  focus={answered}
                  spine={spine}
                  believed={believed}
                  inline={
                    !wide && (
                      <Believed loaded={believed} brief />
                    )
                  }
                  onSaved={(answered) => onAnswered(current, answered)}
                />
              )}
              {asking === "finished" && (
                <FinishedPiece
                  piece={current}
                  onReopen={() => void undoWhat(current)}
                  onDone={list === "waiting" ? next : undefined}
                />
              )}
            </article>
          )}
        </Pane>

        {side && wide && (
          <Pane as="side" label="What we already believed" className={cn(!third && "lg:hidden min-[112.5rem]:block")}>
            <div className="p-step-5 lg:py-step-7">
              {asking === "now" ? (
                <Believed
                  loaded={believed}
                  choice={choosing ? { chosenId: draft.principleId, choose: (principleId) => change({ principleId }) } : undefined}
                />
              ) : shownPayoff || asking === "behind" ? null : (
                <p className="text-ui text-pretty text-muted-foreground">
                  What we already believed opens here once you&apos;ve written what you believed.
                </p>
              )}
            </div>
          </Pane>
        )}
      </Panes>
    </Page>
  );
}

/** The questions already answered, each open to change until the last one is. */
function Answers({
  piece,
  place,
  canChange,
  onChange,
}: {
  piece: QueuePiece;
  place: string[];
  canChange: boolean;
  onChange: (question: "what" | "whose") => void;
}) {
  const answers = [
    { question: "what" as const, name: "what this is", text: names[piece.what!] },
    ...(place.length > 0 && piece.what !== "request"
      ? [{ question: "whose" as const, name: "whose life this is", text: place.join(" › ") }]
      : []),
  ];
  return (
    <ul className="flex flex-col gap-step-1 text-ui">
      {answers.map(({ question, name, text }) => (
        <li key={question} className="flex items-baseline gap-step-1">
          <span className="min-w-0 wrap-anywhere">{text}</span>
          {canChange && (
            <Button
              variant="link"
              size="xs"
              className="max-md:min-h-11"
              aria-label={`Change ${name}`}
              onClick={() => onChange(question)}
            >
              Change
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

const starts = {
  icp: {
    title: "Start with who you build for",
    text: "Write it down as a bet. It does not have to be right: it has to be there, so that what customers say has something to hit.",
    href: "/customers",
    action: "Write down an ICP",
  },
  source: {
    title: "Now bring in what a customer said",
    text: "Paste an interview and keep the words that matter, or write down something you saw. Each piece comes here to be thought about.",
    href: "/interviews",
    action: "Add an interview",
  },
  piece: {
    title: "Keep some words from an interview",
    text: "Open one and select what matters in it. Each piece you keep comes here to be thought about.",
    href: "/interviews",
    action: "Open your interviews",
  },
};

function Start({ missing }: { missing: keyof typeof starts }) {
  const { title, text, href, action } = starts[missing];
  return (
    <Page title="Review">
      <EmptyState
        title={title}
        action={
          <Link href={href} className={buttonVariants()}>
            {action}
          </Link>
        }
      >
        {text}
      </EmptyState>
    </Page>
  );
}
