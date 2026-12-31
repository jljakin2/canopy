"use client";

import { useId, useImperativeHandle, useRef } from "react";

import { Autocomplete } from "@/components/ui/autocomplete";
import { ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import type { Details } from "./drafts";

export type MissingDetails = Partial<Record<"title" | "happenedOn", string>>;

export type DetailsHandle = { focus: (field: "title" | "happenedOn") => void };

/** Title, customer company and date, as they are first written and as they are corrected. */
export function DetailsFields({
  ref,
  value,
  onChange,
  missing,
  companies,
  titleExample,
  disabled,
  className,
}: {
  ref?: React.Ref<DetailsHandle>;
  value: Details;
  onChange: (part: Partial<Details>) => void;
  missing: MissingDetails;
  companies: string[];
  titleExample?: string;
  disabled: boolean;
  className: string;
}) {
  const id = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({
    focus: (field) => (field === "title" ? titleRef : dateRef).current?.focus(),
  }));
  const known = companies.some((name) => name.trim().toLocaleLowerCase() === value.company.trim().toLocaleLowerCase());

  return (
    <div className={className}>
      <Field data-invalid={Boolean(missing.title)}>
        <FieldLabel htmlFor={`${id}-title`}>Title</FieldLabel>
        <Input
          id={`${id}-title`}
          ref={titleRef}
          value={value.title}
          onChange={(event) => onChange({ title: event.target.value })}
          placeholder={titleExample}
          maxLength={300}
          disabled={disabled}
          autoComplete="off"
          aria-invalid={Boolean(missing.title)}
          aria-describedby={`${id}-title-missing`}
        />
        <FieldError id={`${id}-title-missing`}>{missing.title}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-company`}>Customer company</FieldLabel>
        <Autocomplete
          items={companies}
          value={value.company}
          onValueChange={(company) => onChange({ company })}
          disabled={disabled}
          openOnInputClick
        >
          <ComboboxInput
            id={`${id}-company`}
            placeholder="Pick one or type a new one"
            maxLength={200}
            showTrigger={false}
            aria-describedby={`${id}-company-new`}
            className="max-md:h-11"
          />
          <ComboboxContent className="data-empty:hidden">
            <ComboboxList>
              {(name: string) => (
                <ComboboxItem key={name} value={name} className="max-md:min-h-11">
                  <span className="min-w-0 wrap-anywhere">{name}</span>
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Autocomplete>
        <p id={`${id}-company-new`} className="text-ui text-pretty text-muted-foreground empty:hidden">
          {value.company.trim() && !known ? "New: added when you save" : ""}
        </p>
      </Field>
      <Field data-invalid={Boolean(missing.happenedOn)}>
        <FieldLabel htmlFor={`${id}-date`}>Date</FieldLabel>
        <Input
          id={`${id}-date`}
          ref={dateRef}
          type="date"
          value={value.happenedOn}
          onChange={(event) => onChange({ happenedOn: event.target.value })}
          disabled={disabled}
          aria-invalid={Boolean(missing.happenedOn)}
          aria-describedby={`${id}-date-missing`}
        />
        <FieldError id={`${id}-date-missing`}>{missing.happenedOn}</FieldError>
      </Field>
    </div>
  );
}

export function missingDetails({ title, happenedOn }: Details): MissingDetails {
  return {
    ...(!title.trim() && { title: "Give it a title" }),
    ...(!happenedOn && { happenedOn: "Say when it happened" }),
  };
}
