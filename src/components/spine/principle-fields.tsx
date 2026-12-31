"use client";

import { useId, useState } from "react";

import { PersonSelect, PlaceFields, StepSelect } from "@/components/spine/place-fields";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import type { PrincipleDraft } from "@/lib/data/principles";
import type { Spine } from "@/lib/data/types";

/** What a principle is tested against as it is written. Use it beside any box that takes a statement. */
export const principleTest = "Would this still be true if our product did not exist?";

/**
 * Writing a principle: the sentence, where it sits, and where it hurts if that
 * is somewhere else. Start `value` from emptyDraft, with the place filled in
 * when the screen knows it, and hand it to createPrinciple.
 */
export function PrincipleFields({
  spine,
  value,
  onChange,
}: {
  spine: Spine;
  value: PrincipleDraft;
  onChange: (draft: PrincipleDraft) => void;
}) {
  const statementId = useId();
  const elsewhereId = useId();
  const icp = spine.find(({ id }) => id === value.icpId);
  const [elsewhere, setElsewhere] = useState(Boolean(value.hurtsPersonId ?? value.hurtsStepId));

  return (
    <FieldGroup className="gap-step-4">
      <Field>
        <FieldLabel htmlFor={statementId}>Principle</FieldLabel>
        <Textarea
          id={statementId}
          value={value.statement}
          onChange={(event) => onChange({ ...value, statement: event.target.value })}
          aria-describedby={`${statementId}-test`}
          maxLength={1000}
          rows={3}
        />
        <FieldDescription id={`${statementId}-test`}>One sentence about the customer&apos;s life. {principleTest}</FieldDescription>
      </Field>
      <PlaceFields
        spine={spine}
        value={value}
        onChange={(place) =>
          onChange({ ...value, ...place, ...(place.icpId !== value.icpId && { hurtsPersonId: null, hurtsStepId: null }) })
        }
      />
      {icp && (
        <Field orientation="horizontal">
          <Checkbox
            id={elsewhereId}
            checked={elsewhere}
            onCheckedChange={(checked) => {
              setElsewhere(checked);
              if (!checked) onChange({ ...value, hurtsPersonId: null, hurtsStepId: null });
            }}
          />
          <FieldLabel htmlFor={elsewhereId}>It hurts someone else, or at another step</FieldLabel>
        </Field>
      )}
      {icp && elsewhere && (
        <>
          <PersonSelect
            label="Who it hurts"
            icp={icp}
            value={value.hurtsPersonId}
            onChange={(hurtsPersonId) => onChange({ ...value, hurtsPersonId })}
          />
          <StepSelect
            label="Where it hurts"
            icp={icp}
            value={value.hurtsStepId}
            onChange={(hurtsStepId) => onChange({ ...value, hurtsStepId })}
          />
        </>
      )}
    </FieldGroup>
  );
}
