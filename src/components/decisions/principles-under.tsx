"use client";

import Link from "next/link";
import { useId, useOptimistic, useState } from "react";

import { Basis } from "@/components/evidence/basis";
import { useDraft, useSave } from "@/components/principles/drafts";
import { PrincipleForm } from "@/components/principles/new-principle";
import { PlaceLine, type PlaceNames } from "@/components/principles/place";
import { RewordForm } from "@/components/principles/reword";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { emptyDraft } from "@/lib/data/principles";
import type { PrincipleBasis, Spine } from "@/lib/data/types";
import { writeMissingPrinciple } from "@/lib/data/writes";

import { markWrong } from "./actions";

export type Under = {
  principle: PrincipleBasis;
  place: PlaceNames;
  wasWrong: boolean;
  /** Its wording when the decision was made, when that is not its wording now. */
  saidThen: string | null;
  /** The changes this decision itself led to, the first one first. */
  corrections: { id: string; before: string; after: string }[];
};

/** One principle under a decision, with what it rests on now. After a miss it can be marked wrong and corrected here. */
export function PrincipleUnder({ decisionId, missed, under }: { decisionId: string; missed: boolean; under: Under }) {
  const { principle, place, saidThen, corrections } = under;
  const corrected = corrections.length > 0;
  const id = useId();
  const [wrong, showWrong] = useOptimistic(under.wasWrong);
  const [again, setAgain] = useState(false);
  const { problem, save } = useSave();
  const correcting = missed && wrong && (!corrected || again);

  return (
    <li className="flex flex-col gap-step-3 py-step-4">
      <div className="flex flex-col gap-step-2">
        <Link
          href={`/principles/${principle.id}`}
          className="max-w-3xl self-start rounded-sm text-body font-medium text-pretty wrap-anywhere underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {principle.statement}
        </Link>
        <PlaceLine place={place} />
        <Basis principle={principle} />
      </div>
      {saidThen && saidThen !== corrections[0]?.before && (
        <Wording>
          <Said label="When you decided, it said:" words={saidThen} />
        </Wording>
      )}
      {corrections.map(({ id, before, after }) => (
        <Wording key={id}>
          <Said label="Corrected because of this decision. It said:" words={before} />
          <Said label="It was changed to:" words={after} />
        </Wording>
      ))}
      {corrected && corrections.at(-1)?.after !== principle.statement && (
        <Wording>
          <Said label="Reworded again since, for another reason. It now says:" words={principle.statement} />
        </Wording>
      )}
      {missed ? (
        <div className="flex flex-wrap items-center gap-x-step-5 gap-y-step-2">
          <Field orientation="horizontal" className="w-auto max-md:min-h-11">
            <Checkbox
              id={id}
              checked={wrong}
              onCheckedChange={(on) =>
                save(() => {
                  showWrong(on);
                  return markWrong(decisionId, principle.id, on);
                })
              }
            />
            <FieldLabel htmlFor={id}>This was wrong</FieldLabel>
          </Field>
          {wrong && corrected && !again && (
            <Button variant="ghost" size="sm" className="max-md:h-11" onClick={() => setAgain(true)}>
              Correct it again
            </Button>
          )}
        </div>
      ) : (
        wrong && <p className="text-pretty text-ui text-muted-foreground">Marked wrong when this missed.</p>
      )}
      {problem && <FieldError>{problem}</FieldError>}
      {correcting && (
        <RewordForm
          principleId={principle.id}
          statement={principle.statement}
          decisionId={decisionId}
          save="Correct principle"
          onClose={again ? () => setAgain(false) : undefined}
        />
      )}
    </li>
  );
}

function Wording({ children }: { children: React.ReactNode }) {
  return <div className="flex max-w-3xl flex-col gap-step-3 border-s ps-step-4 text-ui">{children}</div>;
}

function Said({ label, words }: { label: string; words: string }) {
  return (
    <div className="flex flex-col gap-step-1">
      <p className="text-pretty text-muted-foreground">{label}</p>
      <p className="text-pretty wrap-anywhere">{words}</p>
    </div>
  );
}

/** Writing the principle nobody had. */
export function WriteMissing({ decisionId, spine }: { decisionId: string; spine: Spine }) {
  const name = `missing:${decisionId}`;
  const { started } = useDraft(name, emptyDraft);
  const [open, setOpen] = useState<boolean | null>(null);

  if (spine.length === 0) {
    return (
      <p className="text-ui text-pretty text-muted-foreground">
        A principle is about one kind of customer.{" "}
        <Link
          href="/customers"
          className="rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Write down an ICP
        </Link>{" "}
        first.
      </p>
    );
  }
  // Something left half written opens by itself.
  if (open ?? started) {
    return (
      <PrincipleForm
        spine={spine}
        name={name}
        label="Save principle"
        write={(draft, id) => writeMissingPrinciple(decisionId, draft, id)}
        onSaved={() => setOpen(false)}
        onClose={() => setOpen(false)}
      />
    );
  }
  return (
    <Button variant="outline" size="tap" className="self-start" onClick={() => setOpen(true)}>
      Write a principle that was missing
    </Button>
  );
}
