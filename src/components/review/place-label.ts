import type { Place } from "@/lib/data/principles";
import type { Spine } from "@/lib/data/types";

/** Where something sits, from the kind of customer inwards. */
export function placeNames(spine: Spine, { icpId, personId, stepId }: Place): string[] {
  const icp = spine.find(({ id }) => id === icpId);
  if (!icp) return [];
  const person = icp.people.find(({ id }) => id === personId);
  const step = icp.journeys.flatMap(({ steps }) => steps).find(({ id }) => id === stepId);
  return [icp.name, person?.name, step?.name].filter((name) => name !== undefined);
}
