"use client";

import { useId, useState } from "react";

import { principleTest } from "@/components/spine/principle-fields";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { changePrinciple } from "@/lib/data/writes";

import { useDraft, useSave } from "./drafts";
import { SaveRow } from "./save-row";

type Wording = { principleId: string; statement: string; /** The missed decision that calls for it. */ decisionId?: string };

/** New wording and why, which the principle's history keeps together. Closing it keeps what was typed. */
export function RewordForm({
  principleId,
  statement,
  decisionId,
  save: saveLabel,
  onClose,
}: Wording & { save: string; onClose?: () => void }) {
  const id = useId();
  const draft = useDraft(`reword:${principleId}:${decisionId ?? "by-hand"}`, { from: statement, statement, why: "" });
  const { saving, problem, save } = useSave();
  const { value } = draft;

  return (
    <FieldGroup className="max-w-2xl gap-step-4">
      <Field>
        <FieldLabel htmlFor={`${id}-statement`}>New wording</FieldLabel>
        <Textarea
          id={`${id}-statement`}
          value={value.statement}
          onChange={(event) => draft.change({ ...value, statement: event.target.value })}
          aria-describedby={`${id}-test`}
          maxLength={1000}
          autoFocus={Boolean(onClose)}
        />
        <FieldDescription id={`${id}-test`}>
          {draft.started && value.from !== statement && "The principle was reworded after you started this. Check it still fits. "}
          {principleTest}
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-why`}>Why did it change?</FieldLabel>
        <Textarea
          id={`${id}-why`}
          value={value.why}
          onChange={(event) => draft.change({ ...value, why: event.target.value })}
          maxLength={10000}
        />
      </Field>
      <SaveRow
        label={saveLabel}
        saving={saving}
        problem={problem}
        onSave={() =>
          save(
            () => changePrinciple({ principleId, seen: statement, statement: value.statement, why: value.why, decisionId }),
            () => {
              draft.sent(value);
              onClose?.();
            },
          )
        }
        onClose={onClose}
      />
    </FieldGroup>
  );
}

/** The button under a principle that opens the form in its place. */
export function Reword({ principleId, statement }: Wording) {
  const [open, setOpen] = useState(false);
  if (open) return <RewordForm principleId={principleId} statement={statement} save="Save wording" onClose={() => setOpen(false)} />;
  return (
    <Button variant="outline" size="tap" className="self-start" onClick={() => setOpen(true)}>
      Reword
    </Button>
  );
}
