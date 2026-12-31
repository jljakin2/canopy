"use client";

import { useEffect, useId, useOptimistic } from "react";

import { useDraft, useSave } from "@/components/principles/drafts";
import { SaveRow } from "@/components/principles/save-row";
import { Field, FieldError, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Outcome } from "@/lib/data/types";

import { setOutcome, writeWhatHappened } from "./actions";
import { outcomes } from "./words";

export function OutcomeChoice({ decisionId, outcome }: { decisionId: string; outcome: Outcome }) {
  const id = useId();
  const [shown, show] = useOptimistic(outcome);
  const { problem, save } = useSave();
  return (
    <Field>
      <FieldTitle id={id}>How did it turn out?</FieldTitle>
      <ToggleGroup
        aria-labelledby={id}
        variant="outline"
        spacing={0}
        value={[shown]}
        onValueChange={([next]) => {
          if (!next) return;
          save(() => {
            show(next as Outcome);
            return setOutcome(decisionId, next as Outcome);
          });
        }}
      >
        {Object.entries(outcomes).map(([value, label]) => (
          <ToggleGroupItem key={value} value={value} className="max-md:h-11">
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {problem && <FieldError>{problem}</FieldError>}
    </Field>
  );
}

/** What came of the decision. The save appears once the words differ from what is kept. */
export function WhatHappened({ decisionId, words }: { decisionId: string; words: string }) {
  const id = useId();
  // `from` is what was kept when this draft was started.
  const { value, started, change, clear, revise } = useDraft(`what-happened:${decisionId}`, { from: words, words });
  const { saving, problem, save } = useSave();
  const typed = started ? value.words : words;
  const changedSince = started && value.from !== words;

  useEffect(() => {
    if (started && value.words === words) clear();
  }, [started, value, words, clear]);

  return (
    <div className="flex flex-col gap-step-3">
      <Field>
        <FieldLabel htmlFor={id}>What happened?</FieldLabel>
        <Textarea
          id={id}
          value={typed}
          onChange={(event) => change({ from: started ? value.from : words, words: event.target.value })}
          maxLength={10000}
          rows={4}
        />
      </Field>
      {changedSince && !saving && typed.trim() !== words && (
        <div className="flex flex-col gap-step-1 border-s ps-step-4 text-ui">
          <p className="text-pretty text-muted-foreground">Saved since you started writing. Yours will replace it:</p>
          <p className="text-pretty wrap-anywhere whitespace-pre-wrap">{words || "Nothing"}</p>
        </div>
      )}
      {(typed.trim() !== words || problem) && (
        <SaveRow
          label="Save"
          saving={saving}
          problem={problem}
          onSave={() =>
            save(
              () => writeWhatHappened(decisionId, words, typed),
              () => revise((now) => ({ from: typed.trim(), words: now.words === typed ? typed.trim() : now.words })),
            )
          }
        />
      )}
    </div>
  );
}
