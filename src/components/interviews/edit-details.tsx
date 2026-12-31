"use client";

import { useLayoutEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";

import { correctDetails } from "./actions";
import { DetailsFields, type DetailsHandle, missingDetails, type MissingDetails } from "./details-fields";
import type { Details } from "./drafts";
import { send } from "./send";

/** Corrects the title, customer company and date. The text itself never changes. */
export function EditDetails({
  sourceId,
  details,
  companies,
  className,
}: {
  sourceId: string;
  details: Details;
  companies: string[];
  className?: string;
}) {
  const fields = useRef<DetailsHandle>(null);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(details);
  const [missing, setMissing] = useState<MissingDetails>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  // A page left behind keeps its state: coming back must not find this still open.
  useLayoutEffect(() => () => setOpen(false), []);

  function save() {
    if (saving) return;
    const wrong = missingDetails(value);
    setMissing(wrong);
    setError(null);
    if (wrong.title) return fields.current?.focus("title");
    if (wrong.happenedOn) return fields.current?.focus("happenedOn");
    // Only what was changed is sent, so that a correction made in another tab stands.
    const changed = Object.fromEntries(
      Object.entries(value).filter(([key, now]) => now.trim() !== details[key as keyof Details]),
    ) as Partial<Details>;
    if (Object.keys(changed).length === 0) return setOpen(false);
    startSaving(async () => {
      const result = await send(() => correctDetails(sourceId, changed));
      if (result.ok) setOpen(false);
      else setError(result.error);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        if (next) {
          setValue(details);
          setMissing({});
          setError(null);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger render={<Button variant="ghost" className={className} />}>Edit</DialogTrigger>
      <DialogContent showCloseButton={false}>
        <form
          noValidate
          aria-busy={saving}
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          className="flex flex-col gap-step-4"
        >
          <DialogHeader>
            <DialogTitle>Edit details</DialogTitle>
            <DialogDescription>The text stays as it was saved.</DialogDescription>
          </DialogHeader>
          <DetailsFields
            ref={fields}
            value={value}
            onChange={(part) => {
              setValue((before) => ({ ...before, ...part }));
              setMissing({});
            }}
            missing={missing}
            companies={companies}
            disabled={saving}
            className="flex flex-col gap-step-4"
          />
          {error && (
            <p role="alert" className="text-ui text-pretty text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" className="max-md:h-11" />} disabled={saving}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={saving} className="max-md:h-11">
              {saving && <Spinner data-icon="inline-start" />}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
