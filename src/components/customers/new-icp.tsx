"use client";

import { PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

import { SavedEarlier } from "@/components/shell/saved-earlier";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

import { createIcp } from "./actions";
import { attempt, useDraft } from "./drafts";

/** `id` is for the new ICP, kept with the words so that saving twice never makes two. */
type Written = { id?: string; name: string; description: string };
const blank: Written = { name: "", description: "" };

/** Writes an ICP down and opens it. */
export function IcpForm({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [text, setText] = useDraft(`new-icp:${workspaceId}`);
  const [error, setError] = useState<React.ReactNode>(null);
  const [saving, startSaving] = useTransition();
  const id = useId();
  const written: Written = text ? JSON.parse(text) : blank;
  const write = (change: Partial<Written>) => setText(JSON.stringify({ id: crypto.randomUUID(), ...written, ...change }));

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        startSaving(async () => {
          setError(null);
          const result = await attempt(() => createIcp(written));
          startSaving(() => {
            if (!result.ok) {
              if (!result.earlier) return setError(result.error);
              write({ id: crypto.randomUUID() });
              return setError(<SavedEarlier href={`/customers/${written.id}`} />);
            }
            setText(null);
            router.push(`/customers/${result.value}`);
          });
        });
      }}
    >
      <fieldset disabled={saving}>
        <FieldGroup className="gap-step-4">
          <Field>
            <FieldLabel htmlFor={`${id}-name`}>What kind of customer?</FieldLabel>
            <Input
              id={`${id}-name`}
              value={written.name}
              placeholder="Regional equipment rental firm"
              autoComplete="off"
              onChange={(event) => write({ name: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-description`}>What is their working life like?</FieldLabel>
            <Textarea
              id={`${id}-description`}
              value={written.description}
              placeholder="Two or three yards, thirty staff, and a phone that rings from six in the morning"
              rows={4}
              onChange={(event) => write({ description: event.target.value })}
            />
          </Field>
          {error && <FieldError>{error}</FieldError>}
          <Button type="submit" size="tap" className="self-start" disabled={saving || !written.name.trim()}>
            {saving && <Spinner data-icon="inline-start" />}
            Write it down
          </Button>
        </FieldGroup>
      </fieldset>
    </form>
  );
}

export function NewIcp({ workspaceId }: { workspaceId: string }) {
  return (
    <Dialog>
      <DialogTrigger render={<Button className="max-md:h-9" />}>
        <PlusIcon data-icon="inline-start" />
        New ICP
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New ICP</DialogTitle>
          <DialogDescription>Another kind of customer worth building for. A guess is fine.</DialogDescription>
        </DialogHeader>
        <IcpForm workspaceId={workspaceId} />
      </DialogContent>
    </Dialog>
  );
}
