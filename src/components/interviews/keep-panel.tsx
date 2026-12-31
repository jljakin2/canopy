"use client";

import { useId, useState, useTransition } from "react";

import { QuotedWords } from "@/components/evidence/quote";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { Result } from "@/lib/data/types";

/** Offered beside selected words: who said them, and Keep. */
export function KeepPanel({
  words,
  speakers,
  speaker,
  onSpeakerChange,
  onKeep,
}: {
  /** Exactly what will be kept. */
  words: string;
  /** Who speaks in it. More than one, and the words are shown before they are kept. */
  speakers: string[];
  speaker: string;
  onSpeakerChange: (speaker: string) => void;
  onKeep: () => Promise<Result<unknown>>;
}) {
  const speakerId = useId();
  const [error, setError] = useState<string | null>(null);
  const [keeping, startKeeping] = useTransition();

  return (
    <form
      aria-label="Keep the selected words"
      onSubmit={(event) => {
        event.preventDefault();
        if (keeping) return;
        setError(null);
        startKeeping(async () => {
          const result = await onKeep();
          if (!result.ok) setError(result.error);
        });
      }}
      className="flex flex-col gap-step-3 rounded-t-xl bg-popover p-step-3 pb-[max(var(--spacing-step-3),env(safe-area-inset-bottom))] text-popover-foreground shadow-lg ring-1 ring-foreground/10 lg:rounded-xl lg:pb-step-3"
    >
      {speakers.length > 1 && (
        <div className="flex flex-col gap-step-2">
          <p className="text-ui text-pretty text-muted-foreground">More than one person speaks here. This is what will be kept:</p>
          <div dir="auto" tabIndex={0} role="group" aria-label="The words that will be kept" className="max-h-56 overflow-y-auto mask-b-from-[calc(100%-var(--spacing-step-5))] pb-step-5 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <QuotedWords text={words} speaker={speakers.join(", ")} />
          </div>
        </div>
      )}
      <div className="flex items-end gap-step-2">
        <Field className="gap-step-1">
          <FieldLabel htmlFor={speakerId}>
            Who said it
          </FieldLabel>
          <Input
            id={speakerId}
            value={speaker}
            onChange={(event) => onSpeakerChange(event.target.value)}
            // Not disabled: that would drop the focus, and the reader could not hand it back to the transcript.
            readOnly={keeping}
            maxLength={200}
            autoComplete="off"
          />
        </Field>
        <Button type="submit" disabled={keeping} focusableWhenDisabled className="max-md:h-11">
          {keeping && <Spinner data-icon="inline-start" />}
          Keep
          <span aria-hidden="true" className="opacity-60 max-lg:hidden">
            ↵
          </span>
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-ui text-pretty text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
