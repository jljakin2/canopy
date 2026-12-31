"use client";

import { SearchIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { Basis } from "@/components/evidence/basis";
import { useDraft, useSave } from "@/components/principles/drafts";
import { HeldEvidence } from "@/components/principles/held-evidence";
import { PlaceLine, type PlaceNames } from "@/components/principles/place";
import type { Held } from "@/components/principles/read";
import { SaveRow } from "@/components/principles/save-row";
import { PageSection } from "@/components/shell/page";
import { SavedEarlier } from "@/components/shell/saved-earlier";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { isBet } from "@/lib/data/principles";
import type { DecisionKind, PrincipleBasis } from "@/lib/data/types";
import { recordDecision } from "@/lib/data/writes";

import { editDecision } from "./actions";
import { kinds } from "./words";

export type Choice = { principle: PrincipleBasis; place: PlaceNames; contradictedBy: Held[] };

export type Written = { title: string; kind: DecisionKind; note: string; principleIds: string[] };

const emptyDecision: Written = { title: "", kind: "product", note: "", principleIds: [] };

export function NewDecision({ choices, userId }: { choices: Choice[]; userId: string }) {
  const router = useRouter();
  const draft = useDraft(`new-decision:${userId}`, emptyDecision);
  const { saving, problem, save } = useSave();
  return (
    <DecisionFields
      choices={choices}
      value={draft.value}
      onChange={draft.change}
      saving={saving}
      problem={problem}
      onSave={(written) =>
        save(
          () => recordDecision({ ...written, id: draft.id }),
          (decisionId) => {
            draft.sent(draft.value);
            router.push(`/decisions/${decisionId}`);
          },
          () => {
            draft.renew();
            return <SavedEarlier href={`/decisions/${draft.id}`} />;
          },
        )
      }
    />
  );
}

/** Changing a decision nobody knows the outcome of yet. `written` is how it stands now. */
export function EditDecision({ decisionId, choices, written }: { decisionId: string; choices: Choice[]; written: Written }) {
  const router = useRouter();
  const now = JSON.stringify(written);
  // `from` is how it stood when this draft was started.
  const draft = useDraft(`edit-decision:${decisionId}`, { from: now, ...written });
  const { saving, problem, save } = useSave();
  const { from, ...value } = draft.value;
  const href = `/decisions/${decisionId}`;
  const reliedOn = choices.filter(({ principle }) => written.principleIds.includes(principle.id));
  return (
    <div className="flex flex-col gap-step-5">
      {from !== now && !saving && (
        <section role="status" className="flex max-w-3xl flex-col items-start gap-step-3 text-ui">
          <p className="text-pretty">
            This decision was changed after you started. Saving replaces it with what is written here. It now says:
          </p>
          <div className="flex flex-col gap-step-2 border-s ps-step-4 wrap-anywhere">
            <p className="font-medium">{written.title}</p>
            <p className="text-muted-foreground">{kinds[written.kind]}</p>
            {written.note && <p className="whitespace-pre-wrap">{written.note}</p>}
            <p className="text-muted-foreground">{reliedOn.length === 0 ? "No principle" : "It relies on"}</p>
            {reliedOn.map(({ principle }) => (
              <p key={principle.id}>{principle.statement}</p>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              draft.clear();
              router.push(href);
            }}
          >
            Keep it as it is
          </Button>
        </section>
      )}
      <DecisionFields
        choices={choices}
        value={value}
        onChange={(next) => draft.change({ from, ...next })}
        saving={saving}
        problem={problem}
        onSave={(next) =>
          save(
            () => editDecision(decisionId, written, next),
            () => {
              draft.clear();
              router.push(href);
            },
          )
        }
      />
    </div>
  );
}

/** A decision, checked against the principles it relies on before it is saved. */
function DecisionFields({
  choices,
  value,
  onChange,
  saving,
  problem,
  onSave,
}: {
  choices: Choice[];
  value: Written;
  onChange: (value: Written) => void;
  saving: boolean;
  problem: React.ReactNode;
  onSave: (value: Written) => void;
}) {
  const id = useId();
  const picked = choices.filter(({ principle }) => value.principleIds.includes(principle.id));

  function pick(principleId: string, on: boolean) {
    const others = value.principleIds.filter((one) => one !== principleId);
    onChange({ ...value, principleIds: on ? [...others, principleId] : others });
  }

  return (
    <div className="grid gap-x-step-7 gap-y-step-6 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
      <FieldGroup className="gap-step-4">
        <Field>
          <FieldLabel htmlFor={`${id}-title`}>What did you decide?</FieldLabel>
          <Input
            id={`${id}-title`}
            value={value.title}
            onChange={(event) => onChange({ ...value, title: event.target.value })}
            maxLength={300}
          />
        </Field>
        <Field>
          <FieldTitle id={`${id}-kind`}>Kind</FieldTitle>
          <ToggleGroup
            aria-labelledby={`${id}-kind`}
            variant="outline"
            spacing={0}
            value={[value.kind]}
            onValueChange={([kind]) => kind && onChange({ ...value, kind: kind as DecisionKind })}
          >
            {Object.entries(kinds).map(([kind, label]) => (
              <ToggleGroupItem key={kind} value={kind} className="max-md:h-11">
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-note`}>Why (optional)</FieldLabel>
          <Textarea
            id={`${id}-note`}
            value={value.note}
            onChange={(event) => onChange({ ...value, note: event.target.value })}
            maxLength={10000}
            rows={3}
          />
        </Field>
      </FieldGroup>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <Picker choices={choices} picked={value.principleIds} onPick={pick} />
      </div>

      <div className="flex flex-col gap-step-5">
        <PageSection title="What it relies on">
          <p role="status" className="text-body text-pretty">
            {verdict(picked)}
          </p>
          {picked.length > 0 && (
            <ul className="flex flex-col divide-y border-y">
              {picked.map((choice) => (
                <Picked key={choice.principle.id} choice={choice} onRemove={() => pick(choice.principle.id, false)} />
              ))}
            </ul>
          )}
        </PageSection>
        <SaveRow
          label="Save decision"
          saving={saving}
          problem={problem}
          onSave={() => onSave({ ...value, principleIds: picked.map(({ principle }) => principle.id) })}
        />
      </div>
    </div>
  );
}

/** What the picked principles amount to, in words and without a score. */
function verdict(picked: Choice[]): string {
  if (picked.length === 0) return "No principle yet. You can save it like this, and it will say so.";
  const bets = picked.filter(({ principle }) => isBet(principle)).length;
  const contradicted = picked.filter(({ principle }) => principle.contradictions > 0).length;
  const all = picked.length;
  const said = [];
  if (bets === all) said.push(all === 1 ? "It relies on a bet and nothing else." : `It relies on ${all} bets and nothing else.`);
  else if (bets > 0) said.push(`${bets} of the ${all} ${bets === 1 ? "is a bet" : "are bets"}.`);
  if (contradicted > 0) {
    said.push(
      all === 1
        ? "Something contradicts it. Read that before you save."
        : `${contradicted} of the ${all} ${contradicted === 1 ? "is" : "are"} contradicted. Read why before you save.`,
    );
  }
  return said.join(" ") || (all === 1 ? "It has support, and nothing contradicts it." : "All have support, and nothing contradicts them.");
}

function Picked({ choice: { principle, contradictedBy }, onRemove }: { choice: Choice; onRemove: () => void }) {
  return (
    <li className="flex flex-col gap-step-3 py-step-4">
      <div className="flex items-start justify-between gap-step-4">
        <p className="text-body font-medium text-pretty wrap-anywhere">{principle.statement}</p>
        <Button variant="ghost" size="sm" className="max-md:h-11" onClick={onRemove} aria-label={`Remove: ${principle.statement}`}>
          Remove
        </Button>
      </div>
      <Basis principle={principle} />
      {contradictedBy.length > 0 && (
        <div className="flex flex-col gap-step-3 border-s ps-step-4">
          <p className="text-ui text-muted-foreground">What contradicts it</p>
          {contradictedBy.map((held) => (
            <HeldEvidence key={held.id} held={held} />
          ))}
        </div>
      )}
    </li>
  );
}

function Picker({
  choices,
  picked,
  onPick,
}: {
  choices: Choice[];
  picked: string[];
  onPick: (principleId: string, on: boolean) => void;
}) {
  const id = useId();
  const [search, setSearch] = useState("");
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = choices.filter(({ principle, place }) => {
    const text = [principle.statement, place.icp, ...place.within, ...place.hurts].join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });

  if (choices.length === 0) {
    return (
      <PageSection title="Principles" description="There are none yet, so there is nothing to check this against.">
        {null}
      </PageSection>
    );
  }
  return (
    <div className="flex flex-col gap-step-3">
      <Field>
        <FieldLabel htmlFor={`${id}-search`}>Pick the principles it relies on</FieldLabel>
        <InputGroup className="max-md:h-11">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            id={`${id}-search`}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Yard, damage, accountant"
          />
        </InputGroup>
      </Field>
      {found.length === 0 ? (
        <p role="status" className="text-pretty text-ui text-muted-foreground">
          No principle has those words.
        </p>
      ) : (
        <ul className="flex flex-col divide-y border-y max-lg:max-h-[60svh] max-lg:overflow-y-auto">
          {found.map(({ principle, place }) => (
            <li key={principle.id}>
              <label className="flex cursor-pointer items-start gap-step-3 px-step-1 py-step-3 hover:bg-muted/50">
                <Checkbox
                  className="mt-0.5"
                  checked={picked.includes(principle.id)}
                  onCheckedChange={(on) => onPick(principle.id, on)}
                />
                <span className="flex min-w-0 flex-col gap-step-1">
                  <span className="text-ui font-medium text-pretty wrap-anywhere">{principle.statement}</span>
                  <PlaceLine place={place} />
                  <Basis principle={principle} />
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
