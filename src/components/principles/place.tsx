import type { PrincipleBasis, Spine } from "@/lib/data/types";

type Placed = Pick<PrincipleBasis, "icp_id" | "person_id" | "step_id" | "hurts_person_id" | "hurts_step_id">;

/** The names of where a principle sits, and of where it hurts. */
export function placeNames(spine: Spine, principle: Placed) {
  const icp = spine.find(({ id }) => id === principle.icp_id);
  const person = (id: string | null) => icp?.people.find((one) => one.id === id)?.name;
  const step = (id: string | null) => icp?.journeys.flatMap(({ steps }) => steps).find((one) => one.id === id)?.name;
  const named = (...names: (string | undefined)[]) => names.filter((name) => name !== undefined);
  return {
    icp: icp?.name ?? "",
    within: named(person(principle.person_id), step(principle.step_id)),
    hurts: named(person(principle.hurts_person_id), step(principle.hurts_step_id)),
  };
}

export type PlaceNames = ReturnType<typeof placeNames>;

/** Where a principle sits, on one quiet line. */
export function PlaceLine({ place }: { place: PlaceNames }) {
  return <span className="text-ui text-muted-foreground">{[place.icp, ...place.within].join(" · ")}</span>;
}
