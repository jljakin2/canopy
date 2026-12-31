"use client";

import { PlusIcon } from "lucide-react";
import { startTransition, useEffect, useId, useOptimistic, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Result } from "@/lib/data/types";

import { attempt, focusField, useDraft, useDrafts } from "./drafts";
import { LeftEarlier } from "./left-earlier";

type Unsaved = { id: string; name: string; error: string };

const parse = (list: string | null): Unsaved[] => (list ? JSON.parse(list) : []);

/**
 * A button that becomes a field. Enter adds the name and leaves the field open
 * for the next one, so a whole journey can be typed in one go.
 */
export function AddInline({
  draftKey,
  action,
  label,
  hint,
  example,
  add,
}: {
  draftKey: string;
  /** The button, for example "Add step". */
  action: string;
  label: string;
  hint?: string;
  example?: string;
  /** The id stays the same when a name is sent again. */
  add: (name: string, id: string) => Promise<Result>;
}) {
  const [draft, setDraft] = useDraft(draftKey);
  const { readDraft, writeDraft } = useDrafts();
  const unsavedKey = `${draftKey}:unsaved`;
  const [unsavedList] = useDraft(unsavedKey);
  const unsaved = parse(unsavedList);
  const [sending, showSending] = useOptimistic<string[], string>([], (names, name) => [...names, name]);
  const [typedHere, setTypedHere] = useState(false);
  // Only what is typed here is added by leaving the field, never what an earlier or another tab left.
  const leftHere = Boolean(draft?.trim()) && !typedHere;
  // Set when Escape closed the field, so focus goes back to the button.
  const refocus = useRef(false);
  const id = useId();
  const field = useRef<HTMLFormElement>(null);

  // What was just added pushes the field along, sometimes past the edge.
  const settled = sending.length === 0;
  useEffect(() => {
    if (settled && field.current?.contains(document.activeElement)) {
      field.current.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [settled]);

  function send(name: string, nameId: string) {
    startTransition(async () => {
      showSending(name);
      const result = await attempt(() => add(name, nameId));
      if (result.ok) return;
      writeDraft(unsavedKey, JSON.stringify([...parse(readDraft(unsavedKey)), { id: nameId, name, error: result.error }]));
    });
  }

  function discard(index: number) {
    const rest = unsaved.filter((_, at) => at !== index);
    writeDraft(unsavedKey, rest.length > 0 ? JSON.stringify(rest) : null);
  }

  function commit() {
    const name = draft?.trim();
    if (!name) return;
    setDraft("", false);
    send(name, crypto.randomUUID());
  }

  return (
    <div className="flex flex-col items-start gap-step-3">
      {sending.map((name, index) => (
        <p key={index} className="text-ui wrap-anywhere text-muted-foreground">
          {name}
        </p>
      ))}
      {unsaved.map(({ id: nameId, name, error }, index) => (
        <div key={nameId} className="flex flex-col gap-step-2 text-ui">
          <p className="wrap-anywhere">{name}</p>
          <p role="alert" className="text-pretty text-destructive">
            {error}
          </p>
          <div className="flex gap-step-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                discard(index);
                send(name, nameId);
              }}
            >
              Try again
            </Button>
            <Button variant="ghost" size="sm" onClick={() => discard(index)}>
              Discard
            </Button>
          </div>
        </div>
      ))}
      {draft === null ? (
        <Button
          ref={(button) => {
            if (button && refocus.current) button.focus();
            refocus.current = false;
          }}
          variant="ghost"
          size="sm"
          className="-ms-step-2 max-md:h-11"
          onClick={() => setDraft("", false)}
        >
          <PlusIcon data-icon="inline-start" />
          {action}
        </Button>
      ) : (
        <form
          ref={field}
          className="w-full max-w-measure scroll-m-step-5"
          onSubmit={(event) => {
            event.preventDefault();
            commit();
          }}
          onBlur={() => {
            if (leftHere) return;
            commit();
            setDraft(null);
          }}
        >
          <Field>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Input
              id={id}
              ref={leftHere ? undefined : focusField}
              value={draft}
              placeholder={example}
              autoComplete="off"
              aria-describedby={hint ? `${id}-hint` : undefined}
              onChange={(event) => {
                setTypedHere(true);
                setDraft(event.target.value, event.target.value.trim() !== "");
              }}
              onKeyDown={(event) => {
                if (event.key !== "Escape") return;
                refocus.current = true;
                setDraft(null);
              }}
            />
            {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
            {leftHere && <LeftEarlier onSave={commit} onDiscard={() => setDraft(null)} />}
          </Field>
        </form>
      )}
    </div>
  );
}
