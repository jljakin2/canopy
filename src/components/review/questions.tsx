"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { answerWhat, answerWhose, finishPiece, parkQuestion } from "@/lib/review/actions";
import type { BelievedPrinciple, QueuePiece } from "@/lib/review/queries";
import { readQuotedTurns } from "@/components/interviews/transcript";
import { PlaceFields } from "@/components/spine/place-fields";
import { PrincipleFields, principleTest } from "@/components/spine/principle-fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { emptyDraft, nowhere, type Place } from "@/lib/data/principles";
import type { PrincipleBasis, Spine, What } from "@/lib/data/types";
import { type Answer, resolveRequest, writeBefore } from "@/lib/data/writes";

import { askFor, Choice, KeyHint, Question } from "./question";
import type { Draft, EffectChoice } from "./use-draft";
import { useChoiceKeys } from "./use-keys";
import type { Loading } from "./use-loaded";
import { useSave } from "./use-save";

type Asked = {
  piece: QueuePiece;
  draft: Draft;
  change: (part: Draft) => void;
  /** Whether the reader has just come from the question before. */
  focus: boolean;
};

/** Holds the answer still while it is saved, so that nothing typed meanwhile is lost with the draft. */
const whileOpen = (saving: boolean, change: Asked["change"]) => (part: Draft) => {
  if (!saving) change(part);
};

const whats: { value: What; label: string; detail: string }[] = [
  { value: "happened", label: "Something that happened", detail: "They did it, or it was done to them." },
  { value: "request", label: "A request", detail: "They asked for something to be built or changed." },
  { value: "opinion", label: "An opinion", detail: "What they think, or say they would do." },
  { value: "compliment", label: "A compliment", detail: "Kind words." },
];

export function WhatQuestion({ piece, draft, change, focus, onSaved }: Asked & { onSaved: (what: What) => void }) {
  const { saving, error, setError, save } = useSave();
  const edit = whileOpen(saving, change);
  const chosen = draft.what ?? piece.what;
  useChoiceKeys(Object.fromEntries(whats.map(({ value }, index) => [String(index + 1), () => edit({ what: value })])));

  async function submit() {
    if (!chosen) return setError("Choose what this is.");
    if (await save(() => answerWhat(piece.id, chosen))) onSaved(chosen);
  }

  return (
    <Question title="What is this?" focus={focus} submit="Continue" saving={saving} error={error} onSubmit={submit}>
      <div role="radiogroup" aria-label="What is this?" className="flex flex-col gap-step-1">
        {whats.map(({ value, label, detail }, index) => (
          <Choice
            key={value}
            name="what"
            hint={String(index + 1)}
            label={label}
            detail={detail}
            checked={chosen === value}
            onChoose={() => edit({ what: value })}
          />
        ))}
      </div>
    </Question>
  );
}

/** A title for what was behind a request: its first words, exactly as they were said. */
function titleBehind({ kind, text, speaker }: QueuePiece) {
  const [{ wordsFrom, to }] = readQuotedTurns(text, speaker).turns;
  const words = text.slice(wordsFrom, to).trim() || text;
  let start = "";
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: "word" }).segment(words)) {
    if (segment.includes("\n") || start.length + segment.length > 60) break;
    start += segment;
  }
  start = start.trim() || [...words].slice(0, 60).join("");
  const shown = start === words ? words : `${start.replace(/[\s\p{P}]+$/u, "")}…`;
  return kind === "quote" ? `Behind “${shown}”` : `Behind: ${shown}`;
}

/** What was behind a request. Its answer is a new observation, never a change to the request. */
export function BehindQuestion({
  piece,
  draft,
  change,
  focus,
  onSaved,
  onLeave,
}: Asked & { onSaved: (newPieceId: string) => void; onLeave: () => void }) {
  const { saving, error, setError, save } = useSave();
  const edit = whileOpen(saving, change);
  const reallyId = useId();
  const shownId = useId();
  const dateId = useId();
  const happenedOn = draft.happenedOn ?? piece.happened_on;

  async function submit(byKey: boolean) {
    const { really = "", shownBy = "" } = draft;
    const missing = !really.trim() ? reallyId : !shownBy.trim() ? shownId : null;
    if (missing) {
      return askFor(missing, "Write what was happening and what showed you, or leave it open.", byKey, setError);
    }
    if (!happenedOn) return askFor(dateId, "Say when it happened.", byKey, setError);
    const resolved = await save(() =>
      resolveRequest({ pieceId: piece.id, really, shownBy, title: titleBehind(piece), happenedOn }),
    );
    if (resolved) onSaved(resolved.value);
  }

  return (
    <Question
      title="What was really going on?"
      note="A request can't hold up a principle. What happened to make them ask can."
      focus={focus}
      typed
      submit="Save what happened"
      saving={saving}
      error={error}
      onSubmit={submit}
      aside={
        <Button variant="ghost" size="tap" onClick={onLeave}>
          Leave it open
        </Button>
      }
    >
      <FieldGroup className="gap-step-4">
        <Field>
          <FieldLabel htmlFor={reallyId}>What was happening to them</FieldLabel>
          <Textarea
            id={reallyId}
            className="min-h-20"
            maxLength={100000}
            value={draft.really ?? ""}
            onChange={(event) => edit({ really: event.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={shownId}>What showed you</FieldLabel>
          <Textarea
            id={shownId}
            maxLength={10000}
            value={draft.shownBy ?? ""}
            onChange={(event) => edit({ shownBy: event.target.value })}
          />
        </Field>
        <Field className="max-w-48">
          <FieldLabel htmlFor={dateId}>Date</FieldLabel>
          <Input
            id={dateId}
            type="date"
            value={happenedOn}
            onChange={(event) => edit({ happenedOn: event.target.value })}
          />
        </Field>
      </FieldGroup>
    </Question>
  );
}

export function WhoseQuestion({
  piece,
  draft,
  change,
  focus,
  spine,
  suggested,
  onPlaced,
  onParked,
}: Asked & {
  spine: Spine;
  /** Where to start from: the ICP the customer company belongs to. */
  suggested: string | null;
  onPlaced: () => void;
  onParked: () => void;
}) {
  const { saving, error, setError, save } = useSave();
  const edit = whileOpen(saving, change);
  const askId = useId();
  const [turned, setTurned] = useState(false);
  const asking = draft.asking ?? false;
  const askNext = draft.askNext ?? piece.ask_next ?? "";
  const place: Place =
    draft.place ??
    (piece.icp_id
      ? { icpId: piece.icp_id, personId: piece.person_id, stepId: piece.step_id }
      : { ...nowhere, icpId: suggested });

  const toggleAsking = () => {
    setError(undefined);
    setTurned(true);
    edit({ asking: !asking });
  };
  useChoiceKeys({ "0": toggleAsking });

  async function submit(byKey: boolean) {
    if (asking) {
      if (!askNext.trim()) return askFor(askId, "Write the question to ask.", byKey, setError);
      if (await save(() => parkQuestion(piece.id, askNext))) onParked();
      return;
    }
    if (!place.icpId) return setError("Choose an ICP, or say that nobody can tell.");
    if (!(await save(() => answerWhose(piece.id, place)))) return;
    // A principle begun at the old place moves with the piece.
    if (draft.principle) change({ principle: { ...draft.principle, ...place, hurtsPersonId: null, hurtsStepId: null } });
    onPlaced();
  }

  return (
    <Question
      key={String(asking)}
      title={asking ? "What will you ask in the next conversation?" : "Whose life is this, and where in it?"}
      note={!asking && piece.ask_next ? `You wanted to ask: ${piece.ask_next}` : undefined}
      focus={focus || turned}
      typed
      submit={asking ? "Keep the question" : "Continue"}
      saving={saving}
      error={error}
      onSubmit={submit}
      aside={
        <Button variant="ghost" size="tap" onClick={toggleAsking}>
          {asking ? "Say whose life it is" : "Nobody can say"}
          <KeyHint>0</KeyHint>
        </Button>
      }
    >
      {asking ? (
        <Field>
          <FieldLabel htmlFor={askId} className="sr-only">
            The question to ask
          </FieldLabel>
          <Textarea
            id={askId}
            className="min-h-20"
            maxLength={2000}
            value={askNext}
            onChange={(event) => edit({ askNext: event.target.value })}
          />
        </Field>
      ) : spine.length === 0 ? (
        <p className="text-ui text-pretty text-muted-foreground">
          There is no ICP yet, which is the kind of customer you build for.{" "}
          <Link href="/customers" className="text-foreground underline underline-offset-4">
            Write down an ICP
          </Link>
          , then come back.
        </p>
      ) : (
        <div className="grid gap-step-4 @lg:grid-cols-3">
          <PlaceFields spine={spine} value={place} onChange={(next) => edit({ place: next })} />
        </div>
      )}
    </Question>
  );
}

/** Asked with nothing else in view. Nothing here may hint at what is already written down. */
export function BeforeQuestion({ piece, draft, change, focus, onSaved, onRefused }: Asked & {
  onSaved: () => void;
  /** It may have been answered in another tab. */
  onRefused: () => void;
}) {
  const { saving, error, setError, save } = useSave();
  const edit = whileOpen(saving, change);
  const id = useId();

  async function submit(byKey: boolean) {
    const before = draft.before ?? "";
    if (!before.trim()) {
      return askFor(id, "Write what you believed, even if you had never thought about it.", byKey, setError);
    }
    if (await save(() => writeBefore(piece.id, before), onRefused)) onSaved();
  }

  return (
    <Question
      title="What did you believe before this?"
      note="Once you save this it can't be changed. Then you'll see what was already written down."
      focus={focus}
      typed
      submit="Save for good"
      saving={saving}
      error={error}
      onSubmit={submit}
    >
      <Field>
        <FieldLabel htmlFor={id} className="sr-only">
          What you believed before this
        </FieldLabel>
        <Textarea
          id={id}
          className="min-h-32"
          maxLength={10000}
          value={draft.before ?? ""}
          onChange={(event) => edit({ before: event.target.value })}
        />
      </Field>
    </Question>
  );
}

const effects: { value: EffectChoice; label: string; detail: string; needsOne?: boolean }[] = [
  { value: "supports", label: "Supports one", detail: "It is what we thought, seen again.", needsOne: true },
  { value: "contradicts", label: "Contradicts one", detail: "We had something wrong.", needsOne: true },
  { value: "new", label: "Is new", detail: "Nothing written down covers it." },
  { value: "nothing", label: "Changes nothing", detail: "It doesn't bear on any of them." },
];

export type Answered = { now: string; answer: Answer; before: PrincipleBasis | null; after: PrincipleBasis | null };

export function NowQuestion({
  piece,
  belief,
  draft,
  change,
  focus,
  spine,
  believed,
  inline,
  onSaved,
}: Asked & {
  belief: { id: string; text: string };
  spine: Spine;
  believed: Loading<BelievedPrinciple[]>;
  /** What was already believed, when there is no room for it at the side. */
  inline?: (pick: (principleId: string) => void) => React.ReactNode;
  onSaved: (answered: Answered) => void;
}) {
  const { saving, error, setError, save } = useSave();
  const edit = whileOpen(saving, change);
  const nowId = useId();
  const rewordingId = useId();
  const statementId = useId();
  const whyId = useId();

  const principles = believed.state === "loaded" ? believed.value : [];
  const none = believed.state === "loaded" && principles.length === 0;
  const { effect } = draft;
  const needsOne = effect === "supports" || effect === "contradicts";
  const chosen = needsOne ? principles.find(({ principle }) => principle.id === draft.principleId)?.principle : undefined;
  const rewording = (chosen && draft.rewordings?.[chosen.id]) ?? { on: false };
  const statement = rewording.statement ?? chosen?.statement ?? "";
  const reword = (part: Partial<typeof rewording>) =>
    chosen && edit({ rewordings: { ...draft.rewordings, [chosen.id]: { ...rewording, ...part } } });
  const newPrinciple = draft.principle ?? {
    ...emptyDraft,
    icpId: piece.icp_id,
    personId: piece.person_id,
    stepId: piece.step_id,
  };

  function choose(value: EffectChoice) {
    setError(undefined);
    edit({ effect: value });
  }
  useChoiceKeys(
    Object.fromEntries(
      effects.map(({ value, needsOne }, index) => [String(index + 1), none && needsOne ? undefined : () => choose(value)]),
    ),
  );

  /** The answer as it stands, or what is missing from it. */
  function answer(): { answer: Answer } | { missing: string; box?: string } {
    if (!effect) return { missing: "Say what this does to what we believed." };
    if (effect === "nothing") return { answer: { effect: null } };
    if (effect === "new") {
      if (!newPrinciple.statement.trim()) return { missing: "Write the new principle." };
      if (!newPrinciple.icpId) return { missing: "Say which ICP the principle is about." };
      return { answer: { effect, principle: newPrinciple } };
    }
    if (!chosen) return { missing: `Choose which one it ${effect}.` };
    if (!rewording.on) return { answer: { effect, principleId: chosen.id } };
    if (statement.trim() === chosen.statement) return { missing: "Change the wording, or leave it as it was.", box: statementId };
    if (!rewording.why?.trim()) return { missing: "Write why the wording changed.", box: whyId };
    return {
      answer: { effect, principleId: chosen.id, reword: { seen: chosen.statement, statement, why: rewording.why } },
    };
  }

  async function submit(byKey: boolean) {
    const given = answer();
    if ("missing" in given) {
      if (given.box) return askFor(given.box, given.missing, byKey, setError);
      return setError(given.missing);
    }
    const now = draft.now ?? "";
    if (!now.trim()) return askFor(nowId, "Write what you believe now.", byKey, setError);
    const saved = await save(
      () => finishPiece(belief.id, now, given.answer),
      // The principle may have been reworded meanwhile: show how it reads now. After a lost
      // answer it stays as it was, because the answer may be saved and is sent again as it is.
      () => believed.state === "loaded" && believed.reload(),
    );
    if (saved) onSaved({ now: now.trim(), answer: given.answer, before: chosen ?? null, after: saved.value });
  }

  return (
    <div className="flex flex-col gap-step-5">
      <section className="flex flex-col gap-step-1">
        <h2 className="text-ui text-balance text-muted-foreground">Before this, you believed</h2>
        <p className="text-body text-pretty wrap-anywhere whitespace-pre-wrap">{belief.text}</p>
        {draft.before && draft.before.trim() !== belief.text && (
          <p className="text-ui text-pretty wrap-anywhere whitespace-pre-wrap text-muted-foreground">
            Written later and not saved: {draft.before}
          </p>
        )}
      </section>
      <Question
        title="What does this do to what we believed?"
        focus={focus}
        typed
        submit="Save"
        saving={saving}
        error={error}
        onSubmit={submit}
      >
        <div role="radiogroup" aria-label="What this does to what we believed" className="flex flex-col gap-step-1">
          {effects.map(({ value, label, detail, needsOne }, index) => (
            <Choice
              key={value}
              name="effect"
              hint={String(index + 1)}
              label={label}
              detail={detail}
              checked={effect === value}
              disabled={none && needsOne}
              onChoose={() => choose(value)}
            />
          ))}
        </div>

        {inline?.((principleId) => edit({ principleId }))}
        {needsOne && !chosen && !inline && (
          <p className="text-ui text-pretty text-muted-foreground" aria-live="polite">
            Now choose which one, from what we already believed.
          </p>
        )}
        {chosen && (
          <FieldGroup className="gap-step-4">
            {!inline && <p className="text-body font-medium text-pretty wrap-anywhere">{chosen.statement}</p>}
            <Field orientation="horizontal">
              <Checkbox
                id={rewordingId}
                checked={rewording.on}
                onCheckedChange={(on) => reword({ on })}
              />
              <FieldLabel htmlFor={rewordingId}>Change its wording</FieldLabel>
            </Field>
            {rewording.on && (
              <>
                <Field>
                  <FieldLabel htmlFor={statementId}>New wording</FieldLabel>
                  <Textarea
                    id={statementId}
                    maxLength={1000}
                    aria-describedby={`${statementId}-test`}
                    value={statement}
                    onChange={(event) => reword({ statement: event.target.value })}
                  />
                  <FieldDescription id={`${statementId}-test`}>{principleTest}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor={whyId}>Why it changed</FieldLabel>
                  <Textarea
                    id={whyId}
                    maxLength={10000}
                    value={rewording.why ?? ""}
                    onChange={(event) => reword({ why: event.target.value })}
                  />
                </Field>
              </>
            )}
          </FieldGroup>
        )}
        {effect === "new" && (
          <PrincipleFields spine={spine} value={newPrinciple} onChange={(principle) => edit({ principle })} />
        )}

        <Field>
          <FieldLabel htmlFor={nowId}>What do you believe now?</FieldLabel>
          <Textarea
            id={nowId}
            className="min-h-20"
            maxLength={10000}
            value={draft.now ?? ""}
            onChange={(event) => edit({ now: event.target.value })}
          />
        </Field>
      </Question>
    </div>
  );
}

