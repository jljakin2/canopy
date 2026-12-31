"use client";

import { useId, useOptimistic, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { InlineText, InlineTextarea, type InlineTextVariants } from "@/components/ui/inline-text";
import type { Result } from "@/lib/data/types";

import { LeftEarlier } from "./left-earlier";
import { attempt, focusField, useDraft, useDrafts } from "./drafts";

/** Where a field keeps its draft. A menu's Rename opens the field by starting one. */
export const nameKey = (id: string) => `name:${id}`;

/** `from` is the text the person started from. */
type Editing = { from: string; text: string };

export function useStartEditing() {
  const { readDraft, writeDraft } = useDrafts();
  return (key: string, value: string) => {
    // One already open has words in it.
    if (readDraft(key) === null) writeDraft(key, JSON.stringify({ from: value, text: value } satisfies Editing), false);
  };
}

/**
 * Text that turns into a field where it stands. Leaving the field saves it,
 * Escape puts it back. A save that fails keeps the field open with the words in it.
 * Words left here earlier, or by another tab, wait for a button: only what is
 * typed here is saved by leaving. When the text was changed elsewhere meanwhile, it shows both and asks which to keep.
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
  /** `seen` is the text the person knows their own replaces. */
  save: (seen: string, text: string) => Promise<Result>;
  /** Enter makes a new line. Otherwise it saves. */
  multiline?: boolean;
}) {
  const [kept, setKept] = useDraft(draftKey);
  const draft = kept === null ? null : (JSON.parse(kept) as Editing);
  const [shown, show] = useOptimistic(value);
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const hintId = useId();
  const [typedHere, setTypedHere] = useState(false);
  // Sent, with no word yet on whether it was saved.
  const unheard = useRef<string | null>(null);
  // Set when the keyboard closed the field, so focus goes back to the text.
  const refocus = useRef(false);

  const typed = draft?.text.trim();
  const moved = draft !== null && draft.from !== value && typed !== draft.from && typed !== value;

  const leftHere = draft !== null && !typedHere && typed !== draft.from && typed !== value;

  function close() {
    setError(null);
    setTypedHere(false);
    setKept(null);
    unheard.current = null;
  }

  /** `seen` is the newer text when the person has chosen theirs over it. */
  function commit(seen = draft?.from) {
    if (draft === null || seen === undefined || saving) return;
    const text = draft.text.trim();
    // A name cannot be nothing, so emptying one puts it back.
    if (!text && !multiline) return close();
    if (text === value || text === draft.from) {
      if (unheard.current === null) return close();
      // An earlier try may have been saved, and this puts the text back.
      seen = unheard.current;
    }
    setError(null);
    unheard.current = text;
    startSaving(async () => {
      show(text);
      const result = await attempt(() => save(seen, text));
      if (!result.ok) return startSaving(() => setError(result.error));
      unheard.current = null;
      setTypedHere(false);
      setKept(null);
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
        onClick={() => !saving && setKept(JSON.stringify({ from: value, text: value } satisfies Editing), false)}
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
        ref={leftHere ? undefined : focusField}
        aria-label={label}
        aria-invalid={error !== null}
        aria-describedby={moved || error ? hintId : undefined}
        value={draft.text}
        placeholder={placeholder}
        onChange={(event) => {
          setError(null);
          setTypedHere(true);
          const text = event.target.value;
          setKept(JSON.stringify({ from: draft.from, text } satisfies Editing), text !== draft.from);
        }}
        // After a failure only the button sends it, so the page doesn't move under the next click.
        onBlur={() => !error && !moved && !leftHere && commit()}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          const done = event.key === "Enter" && (!multiline || event.metaKey || event.ctrlKey);
          if (!done && event.key !== "Escape") return;
          event.preventDefault();
          refocus.current = true;
          if (done && moved) return;
          if (done) commit();
          else close();
        }}
      />
      {moved && (
        <div className="flex flex-col items-start gap-step-2 text-ui font-normal">
          <p id={hintId} role="alert" className="text-pretty text-destructive">
            {error ?? "This was changed elsewhere after you started."} It now says:
          </p>
          <p className="wrap-anywhere whitespace-pre-wrap">{value || "Nothing"}</p>
          <div className="flex flex-wrap gap-step-2">
            <Button variant="outline" size="sm" onClick={() => commit(value)}>
              Replace it with mine
            </Button>
            <Button variant="ghost" size="sm" onClick={close}>
              Keep what it says
            </Button>
          </div>
        </div>
      )}
      {error && !moved && (
        <div className="flex flex-wrap items-center gap-step-2">
          <p id={hintId} role="alert" className="text-ui text-pretty text-destructive">
            {error}
          </p>
          <Button variant="outline" size="sm" onClick={() => commit()}>
            Try again
          </Button>
        </div>
      )}
      {leftHere && !moved && !error && <LeftEarlier onSave={() => commit()} onDiscard={close} />}
    </div>
  );
}
