"use client";

import { PlusIcon } from "lucide-react";
import { useState, useTransition } from "react";

import { SavedEarlier } from "@/components/shell/saved-earlier";
import { PrincipleFields } from "@/components/spine/principle-fields";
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
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { emptyDraft, type PrincipleDraft } from "@/lib/data/principles";
import type { Spine } from "@/lib/data/types";
import { createPrinciple } from "@/lib/data/writes";

import { attempt, useDraft } from "./drafts";

/** `id` is for the new principle, kept with the words so that saving twice never makes two. */
type Written = PrincipleDraft & { id?: string };

/** Writes a principle with its place already filled in. Closing keeps what was written for next time. */
export function AddPrinciple({
  icp,
  personId = null,
  stepId = null,
  at,
}: {
  icp: Spine[number];
  personId?: string | null;
  stepId?: string | null;
  /** The place's name, to tell one button from the next. */
  at: string;
}) {
  const [text, setText] = useDraft(`principle:${stepId ?? personId ?? icp.id}`);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<React.ReactNode>(null);
  const [saving, startSaving] = useTransition();
  const draft: Written = text ? JSON.parse(text) : { ...emptyDraft, icpId: icp.id, personId, stepId };
  const action = draft.statement.trim() ? "Finish principle" : "Add principle";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div className="text-muted-foreground">
        <DialogTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className="-ms-step-2 max-md:h-11"
              aria-label={`${action}: ${at}`}
            />
          }
        >
          <PlusIcon data-icon="inline-start" />
          {action}
        </DialogTrigger>
      </div>
      <DialogContent className="max-h-[calc(100svh-var(--spacing-step-6))] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a principle</DialogTitle>
          <DialogDescription>It starts as a bet, and stays one until something that happened supports it.</DialogDescription>
        </DialogHeader>
        <form
          className="contents"
          onSubmit={(event) => {
            event.preventDefault();
            startSaving(async () => {
              setError(null);
              const result = await attempt(() => createPrinciple(draft, draft.id));
              startSaving(() => {
                if (!result.ok) {
                  if (!result.earlier) return setError(result.error);
                  setText(JSON.stringify({ ...draft, id: crypto.randomUUID() }));
                  return setError(<SavedEarlier href={`/principles/${draft.id}`} />);
                }
                setText(null);
                setOpen(false);
              });
            });
          }}
        >
          <fieldset disabled={saving}>
            <PrincipleFields spine={[icp]} value={draft} onChange={(next) => setText(JSON.stringify({ id: crypto.randomUUID(), ...next }))} />
          </fieldset>
          {error && <FieldError>{error}</FieldError>}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
            <Button type="submit" disabled={saving || !draft.statement.trim() || !draft.icpId}>
              {saving && <Spinner data-icon="inline-start" />}
              Add principle
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
