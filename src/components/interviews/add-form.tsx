"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";

import { Page } from "@/components/shell/page";
import { Autocomplete } from "@/components/ui/autocomplete";
import { Button } from "@/components/ui/button";
import { ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { isId } from "@/lib/data/ids";
import type { SourceKind } from "@/lib/data/types";

import { saveDraft } from "./actions";
import { ConfirmDelete } from "./confirm-delete";
import { claimDraft, type Draft, dropDraft, isEmpty, readDrafts, storeDraft } from "./drafts";
import { send } from "./send";
import { kindNames } from "./words";

const bodyLabels: Record<SourceKind, string> = {
  transcript: "Transcript",
  observation: "What you saw",
  usage: "What people did",
};

const examples: Record<SourceKind, { title: string; body: string }> = {
  transcript: { title: "Call with the yard manager", body: "Paste the whole transcript" },
  observation: { title: "Morning at the returns desk", body: "Someone wrote the damage on their glove, then on the form" },
  usage: { title: "Check-ins without photos", body: "4 of 11 yards added no photos to any check-in in November" },
};

/** The most one source holds, in characters as the database counts them. */
const mostCharacters = 500_000;

type Missing = Partial<Record<"title" | "happenedOn" | "body", string>>;

/** Pasting a transcript, or writing an observation or a usage fact. The draft is this browser's until it is saved. */
export function AddForm({ userId, companies }: { userId: string; companies: string[] }) {
  const router = useRouter();
  const formId = useId();
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [stored, setStored] = useState(true);
  const [taken, setTaken] = useState(false);
  const [missing, setMissing] = useState<Missing>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const titleRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const hold = new AbortController();
    const wanted = window.location.hash.slice(1);
    void claimDraft(userId, isId(wanted) ? wanted : null, hold.signal).then(({ id, taken }) => {
      if (hold.signal.aborted) return;
      window.history.replaceState(null, "", `#${id}`);
      setDraft(readDrafts(userId).find((kept) => kept.id === id) ?? emptyDraft());
      setMissing({});
      setError(null);
      setTaken(taken);
      setDraftId(id);
    });
    return () => {
      hold.abort();
      setDraftId(null);
    };
  }, [userId]);

  // Only when the browser would not store the draft is leaving a way to lose it.
  const unsafe = !stored && !isEmpty(draft);
  useEffect(() => {
    if (!unsafe) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsafe]);

  function change(part: Partial<Draft>) {
    if (!draftId) return;
    const next = { ...draft, ...part };
    setDraft(next);
    setStored(storeDraft(userId, draftId, next));
    setMissing((before) => ({ ...before, ...Object.fromEntries(Object.keys(part).map((key) => [key, undefined])) }));
  }

  function save() {
    if (!draftId || saving) return;
    const wrong = whatIsMissing(draft);
    setMissing(wrong);
    setError(null);
    if (wrong.title) return titleRef.current?.focus();
    if (wrong.happenedOn) return dateRef.current?.focus();
    if (wrong.body) return bodyRef.current?.focus();
    startSaving(async () => {
      const result = await send(() => saveDraft(userId, draftId, draft));
      if (!result.ok) return setError(result.error);
      dropDraft(userId, draftId);
      router.push(`/interviews/${result.value}`);
    });
  }

  const known = companies.some((name) => name.trim().toLocaleLowerCase() === draft.company.trim().toLocaleLowerCase());

  return (
    <Page
      title="Add"
      parent={{ href: "/interviews", label: "Interviews and notes" }}
      actions={
        draftId && (
          <>
            {!isEmpty(draft) && (
              <ConfirmDelete
                label="Discard"
                disabled={saving}
                title="Discard this draft?"
                action="Discard draft"
                onDelete={async () => {
                  dropDraft(userId, draftId);
                  setDraft(emptyDraft());
                  setMissing({});
                  setError(null);
                  return { ok: true, value: undefined };
                }}
              >
                It was never saved, so the text goes for good.
              </ConfirmDelete>
            )}
            <Button type="submit" form={formId} disabled={saving} className="max-md:h-11">
              {saving && <Spinner data-icon="inline-start" />}
              {saving ? "Saving" : "Save"}
            </Button>
          </>
        )
      }
    >
      {draftId ? (
        <form
          id={formId}
          noValidate
          aria-busy={saving}
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto"
        >
          <fieldset
            disabled={saving}
            className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-step-4 p-step-4 md:p-step-5"
          >
            <ToggleGroup
              aria-label="Kind"
              variant="outline"
              spacing={0}
              disabled={saving}
              value={[draft.kind]}
              onValueChange={([kind]) => kind && change({ kind: kind as SourceKind })}
              className="max-md:w-full"
            >
              {Object.entries(kindNames).map(([kind, name]) => (
                <ToggleGroupItem key={kind} value={kind} className="max-md:h-11 max-md:flex-1">
                  {name}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <div className="grid items-start gap-step-4 md:grid-cols-[minmax(0,1fr)_16rem_10rem]">
              <Field data-invalid={Boolean(missing.title)}>
                <FieldLabel htmlFor={`${formId}-title`}>Title</FieldLabel>
                <Input
                  id={`${formId}-title`}
                  ref={titleRef}
                  value={draft.title}
                  onChange={(event) => change({ title: event.target.value })}
                  placeholder={examples[draft.kind].title}
                  maxLength={300}
                  autoComplete="off"
                  aria-invalid={Boolean(missing.title)}
                  aria-describedby={`${formId}-title-missing`}
                />
                <FieldError id={`${formId}-title-missing`}>{missing.title}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor={`${formId}-company`}>Customer company</FieldLabel>
                <Autocomplete
                  items={companies}
                  value={draft.company}
                  onValueChange={(company) => change({ company })}
                  disabled={saving}
                  openOnInputClick
                >
                  <ComboboxInput
                    id={`${formId}-company`}
                    placeholder="Pick one or type a new one"
                    maxLength={200}
                    showTrigger={false}
                    aria-describedby={`${formId}-company-new`}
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
                <p id={`${formId}-company-new`} className="text-ui text-pretty text-muted-foreground empty:hidden">
                  {draft.company.trim() && !known ? "New: added when you save" : ""}
                </p>
              </Field>
              <Field data-invalid={Boolean(missing.happenedOn)}>
                <FieldLabel htmlFor={`${formId}-date`}>Date</FieldLabel>
                <Input
                  id={`${formId}-date`}
                  ref={dateRef}
                  type="date"
                  value={draft.happenedOn}
                  onChange={(event) => change({ happenedOn: event.target.value })}
                  aria-invalid={Boolean(missing.happenedOn)}
                  aria-describedby={`${formId}-date-missing`}
                />
                <FieldError id={`${formId}-date-missing`}>{missing.happenedOn}</FieldError>
              </Field>
            </div>
            <Field data-invalid={Boolean(missing.body)} className="min-h-0 flex-1">
              <FieldLabel htmlFor={`${formId}-body`}>{bodyLabels[draft.kind]}</FieldLabel>
              <Textarea
                id={`${formId}-body`}
                ref={bodyRef}
                value={draft.body}
                onChange={(event) => change({ body: event.target.value })}
                placeholder={examples[draft.kind].body}
                dir="auto"
                aria-invalid={Boolean(missing.body)}
                aria-describedby={`${formId}-body-missing ${formId}-state`}
                // Its own scroll: growing to fit a whole call would push everything else away.
                className="field-sizing-fixed min-h-64 flex-1 resize-none"
              />
              <FieldError id={`${formId}-body-missing`}>{missing.body}</FieldError>
            </Field>
            <div id={`${formId}-state`} className="min-h-5 text-ui text-muted-foreground">
              {error ? (
                <p role="alert" className="text-pretty text-destructive">
                  {error} {stored && "Your draft is kept in this browser."}
                </p>
              ) : isEmpty(draft) ? (
                taken && <p className="text-pretty">That draft is open in another tab. This is a new one.</p>
              ) : (
                <p className="text-pretty">
                  {stored
                    ? "Draft kept in this browser until you save"
                    : "This browser can’t keep a draft. Save before you close the page."}
                </p>
              )}
            </div>
          </fieldset>
        </form>
      ) : (
        <div aria-busy="true" className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-step-4 p-step-4 md:p-step-5">
          <Skeleton className="h-8 w-72 max-w-full" />
          <Skeleton className="h-8" />
          <Skeleton className="flex-1" />
        </div>
      )}
    </Page>
  );
}

function emptyDraft(): Draft {
  const today = new Date();
  const local = new Date(today.getTime() - today.getTimezoneOffset() * 60_000);
  return { kind: "transcript", title: "", company: "", happenedOn: local.toISOString().slice(0, 10), body: "" };
}

function whatIsMissing({ kind, title, happenedOn, body }: Draft): Missing {
  const wrong: Missing = {};
  if (!title.trim()) wrong.title = "Give it a title";
  if (!happenedOn) wrong.happenedOn = "Say when it happened";
  if (!body.trim()) wrong.body = kind === "transcript" ? "Paste the transcript" : "Write it down";
  // Counting characters is slow, so only a text that could be too long is counted.
  const characters = body.length > mostCharacters ? [...body].length : 0;
  if (characters > mostCharacters) {
    const number = new Intl.NumberFormat("en-GB");
    wrong.body = `This is ${number.format(characters)} characters and one page holds ${number.format(mostCharacters)}. Save it in two parts.`;
  }
  return wrong;
}
