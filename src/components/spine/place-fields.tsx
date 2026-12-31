"use client";

import { useId } from "react";

import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Place } from "@/lib/data/principles";
import type { Spine } from "@/lib/data/types";

type Icp = Spine[number];

/** Which ICP, which person, which step. Choosing another ICP clears the other two, which belong to it. */
export function PlaceFields({
  spine,
  value,
  onChange,
}: {
  spine: Spine;
  value: Place;
  onChange: (place: Place) => void;
}) {
  const icp = spine.find(({ id }) => id === value.icpId);
  return (
    <>
      <PlaceSelect
        label="ICP"
        none="Choose an ICP"
        groups={[{ options: spine.map(({ id, name }) => ({ id, name })) }]}
        value={value.icpId}
        onChange={(icpId) => onChange({ icpId, personId: null, stepId: null })}
      />
      {icp && (
        <>
          <PersonSelect
            label="Person"
            icp={icp}
            value={value.personId}
            onChange={(personId) => onChange({ ...value, personId })}
          />
          <StepSelect label="Step" icp={icp} value={value.stepId} onChange={(stepId) => onChange({ ...value, stepId })} />
        </>
      )}
    </>
  );
}

type ChoiceProps = { label: string; icp: Icp; value: string | null; onChange: (id: string | null) => void };

export function PersonSelect({ icp, ...props }: ChoiceProps) {
  return (
    <PlaceSelect {...props} none="Anyone there" groups={[{ options: icp.people.map(({ id, name }) => ({ id, name })) }]} />
  );
}

export function StepSelect({ icp, ...props }: ChoiceProps) {
  return (
    <PlaceSelect
      {...props}
      none="No one step"
      groups={icp.journeys.map(({ name, steps }) => ({ label: name, options: steps.map(({ id, name }) => ({ id, name })) }))}
    />
  );
}

function PlaceSelect({
  label,
  none,
  groups,
  value,
  onChange,
}: {
  label: string;
  /** What choosing nothing is called. */
  none: string;
  groups: { label?: string; options: { id: string; name: string }[] }[];
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const id = useId();
  const filled = groups.filter(({ options }) => options.length > 0);
  const items = [{ value: null, label: none }, ...filled.flatMap(({ options }) => options.map((o) => ({ value: o.id, label: o.name })))];
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select items={items} value={value} onValueChange={(next: string | null) => onChange(next)}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={null}>{none}</SelectItem>
          </SelectGroup>
          {filled.map((group, index) => (
            <SelectGroup key={group.label ?? index}>
              {group.label && <SelectLabel>{group.label}</SelectLabel>}
              {group.options.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.name}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
