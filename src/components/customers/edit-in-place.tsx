"use client";

import { useId, useOptimistic, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { InlineText, InlineTextarea, type InlineTextVariants } from "@/components/ui/inline-text";
import type { Result } from "@/lib/data/types";

import { attempt, focusField, useDraft, writeDraft } from "./drafts";

/** Where a field keeps its draft. A menu's Rename opens the field by starting one. */
export const nameKey = (id: string) => `name:${id}`;
export const startEditing = (key: string, value: string) => writeDraft(key, value);

/**
 * Text that turns into a field where it stands. Leaving the field saves it,
 * Escape puts it back. A save that fails keeps the field open with the words in it.
 */
export function EditInPlace({
  draftKey,
  label,
  value,
  placeholder,
  save,
  multiline = false,
  ...look
}: InlineTextVariants & {
  draftKey: string;
  /** Names the field, for example "Step name". */
  label: string;
  value: string;
  /** Invites the first words. Only for text that may be empty. */
  placeholder?: string;
  save: (text: string) => Promise<Result>;
  /** Enter makes a new line. Otherwise it saves. */
  multiline?: boolean;
}) {
  const [draft, setDraft] = useDraft(draftKey);
  const [shown, show] = useOptimistic(value);
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const hintId = useId();
  // Set when the keyboard closed the field, so focus goes back to the text.
  const refocus = useRef(false);

  function close() {
    setError(null);
    setDraft(null);
  }

  function commit() {
    if (draft === null || saving) return;
    const text = draft.trim();
    // A name cannot be nothing, so emptying one puts it back.
    if (text === value || (!text && !multiline)) return close();
    setError(null);
    startSaving(async () => {
      show(text);
      const result = await attempt(() => save(text));
      if (result.ok) setDraft(null);
      else startSaving(() => setError(result.error));
    });
  }

  if (draft === null || saving) {
    return (
      <InlineText
        {...look}
        empty={!shown}
        ref={(button) => {
          if (button && refocus.current) button.focus();
          refocus.current = false;
        }}
        aria-disabled={saving}
        aria-describedby={hintId}
        onClick={() => !saving && setDraft(value)}
      >
        {shown || placeholder}
        <span id={hintId} hidden>
          Press to edit
        </span>
      </InlineText>
    );
  }

  return (
    <div className="flex flex-col gap-step-2">
      <InlineTextarea
        {...look}
        ref={focusField}
        aria-label={label}
        aria-invalid={error !== null}
        aria-describedby={error ? hintId : undefined}
        value={draft}
        placeholder={placeholder}
        onChange={(event) => {
          setError(null);
          setDraft(event.target.value);
        }}
        // After a failure only Try again sends it, so the page doesn't move under the next click.
        onBlur={() => !error && commit()}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          const done = event.key === "Enter" && (!multiline || event.metaKey || event.ctrlKey);
          if (!done && event.key !== "Escape") return;
          event.preventDefault();
          refocus.current = true;
          if (done) commit();
          else close();
        }}
      />
      {error && (
        <div className="flex flex-wrap items-center gap-step-2">
          <p id={hintId} role="alert" className="text-ui text-pretty text-destructive">
            {error}
          </p>
          <Button variant="outline" size="sm" onClick={commit}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}
