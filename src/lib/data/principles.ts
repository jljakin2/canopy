import type { PrincipleBasis } from "./types";

type Counts = Pick<PrincipleBasis, "quotes" | "usage_facts" | "observations">;

/** Nothing supports it yet. */
export function isBet({ quotes, usage_facts, observations }: Counts): boolean {
  return quotes + usage_facts + observations === 0;
}

/** Where a principle, or a piece, sits in a customer's life. */
export type Place = { icpId: string | null; personId: string | null; stepId: string | null };

export const nowhere: Place = { icpId: null, personId: null, stepId: null };

/** A principle being written. */
export type PrincipleDraft = Place & {
  statement: string;
  hurtsPersonId: string | null;
  hurtsStepId: string | null;
};

export const emptyDraft: PrincipleDraft = { ...nowhere, statement: "", hurtsPersonId: null, hurtsStepId: null };
