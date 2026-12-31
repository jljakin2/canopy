"use client";

import { useRouter } from "next/navigation";

import { SavedEarlier } from "@/components/shell/saved-earlier";
import { PrincipleFields } from "@/components/spine/principle-fields";
import { emptyDraft, type PrincipleDraft } from "@/lib/data/principles";
import type { Result, Spine } from "@/lib/data/types";
import { createPrinciple } from "@/lib/data/writes";

import { useDraft, useInBrowser, useSave } from "./drafts";
import { SaveRow } from "./save-row";

/** Writing a principle, kept as it is typed. `name` tells this draft from others. */
export function PrincipleForm({
  spine,
  name,
  label,
  write,
  onSaved,
  onClose,
}: {
  spine: Spine;
  name: string;
  label: string;
  write: (draft: PrincipleDraft, id?: string) => Promise<Result<string>>;
  onSaved: (id: string) => void;
  onClose?: () => void;
}) {
  const inBrowser = useInBrowser();
  const draft = useDraft(name, spine.length === 1 ? { ...emptyDraft, icpId: spine[0].id } : emptyDraft);
  const { saving, problem, save } = useSave();
  const value = stillThere(draft.value, spine);
  return (
    <div className="flex max-w-2xl flex-col gap-step-5">
      {/* The fields decide what to open when they first appear, so they start again once a kept draft can be read. */}
      <PrincipleFields key={String(inBrowser)} spine={spine} value={value} onChange={draft.change} />
      <SaveRow
        label={label}
        saving={saving}
        problem={problem}
        onSave={() =>
          save(
            () => write(value, draft.id),
            (id) => {
              draft.sent(draft.value);
              onSaved(id);
            },
            () => {
              draft.renew();
              return <SavedEarlier href={`/principles/${draft.id}`} />;
            },
          )
        }
        onClose={onClose}
      />
    </div>
  );
}

/** A kept draft without the places that have been deleted since. */
function stillThere(draft: PrincipleDraft, spine: Spine): PrincipleDraft {
  const icp = spine.find(({ id }) => id === draft.icpId);
  const steps = icp?.journeys.flatMap((journey) => journey.steps);
  const among = (rows: { id: string }[] | undefined, id: string | null) => (rows?.some((row) => row.id === id) ? id : null);
  return {
    ...draft,
    icpId: icp?.id ?? null,
    personId: among(icp?.people, draft.personId),
    stepId: among(steps, draft.stepId),
    hurtsPersonId: among(icp?.people, draft.hurtsPersonId),
    hurtsStepId: among(steps, draft.hurtsStepId),
  };
}

export function NewPrinciple({ spine, userId }: { spine: Spine; userId: string }) {
  const router = useRouter();
  return (
    <PrincipleForm
      spine={spine}
      name={`new-principle:${userId}`}
      label="Save principle"
      write={createPrinciple}
      onSaved={(id) => router.push(`/principles/${id}`)}
    />
  );
}
