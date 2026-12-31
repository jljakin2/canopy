"use client";

import { useLayoutEffect, useRef, useState, useTransition } from "react";

import { useDraft } from "@/components/principles/drafts";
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
import { formatDate } from "@/lib/dates";

import { correctDetails } from "./actions";
import { DetailsFields, type DetailsHandle, missingDetails, type MissingDetails } from "./details-fields";
import type { Details } from "./drafts";
import { send } from "./send";

const labels: Record<keyof Details, string> = { title: "Title", company: "Customer company", happenedOn: "Date" };

/** Corrects the title, customer company and date. The text itself never changes. What is typed stays in this browser until it is saved or discarded. */
export function EditDetails({
  userId,
  sourceId,
  details,
  companies,
  className,
}: {
  userId: string;
  sourceId: string;
  details: Details;
  companies: string[];
  className?: string;
}) {
  const fields = useRef<DetailsHandle>(null);
  const [open, setOpen] = useState(false);
  // `from` is how they were when the first change was typed.
  const draft = useDraft(`edit-details:${userId}:${sourceId}`, { from: details, value: details });
  const { from, value } = draft.value;
  const [missing, setMissing] = useState<MissingDetails>({});
  const [error, setError] = useState<string | null>(null);
  /** Fields sent once with no word on whether they were saved. */
  const [tried, setTried] = useState<(keyof Details)[]>([]);
  const [saving, startSaving] = useTransition();

  // A page left behind keeps its state: coming back must not find this still open.
  useLayoutEffect(() => () => setOpen(false), []);

  const changed = (Object.keys(details) as (keyof Details)[]).filter(
    (key) => value[key].trim() !== from[key] || tried.includes(key),
  );
  /** What was changed here and, meanwhile, elsewhere. */
  const clashes = changed.filter((key) => details[key] !== from[key] && details[key] !== value[key].trim());

  function save() {
    if (saving) return;
    const wrong = missingDetails(value);
    setMissing(wrong);
    setError(null);
    if (wrong.title) return fields.current?.focus("title");
    if (wrong.happenedOn) return fields.current?.focus("happenedOn");
    // Only what was changed is sent, so that a correction made in another tab stands.
    if (changed.length === 0) {
      draft.clear();
      return setOpen(false);
    }
    const sent: Partial<Details> = Object.fromEntries(changed.map((key) => [key, value[key]]));
    startSaving(async () => {
      const result = await send(() => correctDetails(sourceId, details, sent));
      if (result.ok) {
        draft.clear();
        setOpen(false);
      } else {
        setTried(changed);
        setError(result.error);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        if (next) {
          setTried([]);
          setMissing({});
          setError(null);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger render={<Button variant="ghost" className={className} />}>{draft.started && !open ? "Finish editing" : "Edit"}</DialogTrigger>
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
              draft.change({ from, value: { ...value, ...part } });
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
          {clashes.length > 0 && !saving && (
            <div className="flex flex-col gap-step-2 text-ui">
              <p role="status" className="text-pretty text-muted-foreground">
                {!error && "This was changed elsewhere after you started. "}Saving now replaces it with yours. It says:
              </p>
              <dl className="flex flex-col gap-step-1">
                {clashes.map((key) => (
                  <div key={key} className="flex gap-step-2">
                    <dt className="shrink-0 text-muted-foreground">{labels[key]}</dt>
                    <dd className="min-w-0 wrap-anywhere">
                      {(key === "happenedOn" ? formatDate(details[key]) : details[key]) || "None"}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" className="max-md:h-11" />} disabled={saving} onClick={draft.clear}>
              {draft.started ? "Discard changes" : "Cancel"}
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
