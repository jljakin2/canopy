import Link from "next/link";

import { Basis } from "@/components/evidence/basis";
import type { PrincipleBasis, Spine } from "@/lib/data/types";

type Icp = Spine[number];
type Spot = { personId: string | null; stepId: string | null };

const startOf = (principle: PrincipleBasis): Spot => ({ personId: principle.person_id, stepId: principle.step_id });
const hurtOf = (principle: PrincipleBasis): Spot => ({
  personId: principle.hurts_person_id,
  stepId: principle.hurts_step_id,
});

/** On its step when it has one, with its person when it does not, and otherwise with the whole company. */
const sits = (spot: Spot, at: Spot) =>
  at.stepId ? spot.stepId === at.stepId : !spot.stepId && spot.personId === at.personId;

const isSomewhere = ({ personId, stepId }: Spot) => Boolean(personId ?? stepId);

/** The principles that start at a spot, then those that start elsewhere and are felt there. */
export function principlesAt(principles: PrincipleBasis[], at: Spot) {
  const starting = principles.filter((principle) => sits(startOf(principle), at));
  const hurting = principles.filter(
    (principle) => isSomewhere(hurtOf(principle)) && sits(hurtOf(principle), at) && !sits(startOf(principle), at),
  );
  return { starting, hurting };
}

export function PrincipleList({ icp, principles, at }: { icp: Icp; principles: PrincipleBasis[]; at: Spot }) {
  const { starting, hurting } = principlesAt(principles, at);
  if (starting.length + hurting.length === 0) return null;
  const personOf = (spot: Spot) => (at.stepId ? icp.people.find(({ id }) => id === spot.personId)?.name : undefined);

  return (
    <ul className="flex flex-col gap-step-4">
      {starting.map((principle) => {
        const hurts = hurtOf(principle);
        const person = personOf(startOf(principle));
        return (
          <Entry key={principle.id} principle={principle}>
            {person && <span>{person}</span>}
            {isSomewhere(hurts) &&
              (sits(hurts, at) ? (
                hurts.personId !== principle.person_id && <span>Hurts {personOf(hurts) ?? "others"} here too</span>
              ) : (
                <span>
                  Hurts <SpotLink icp={icp} spot={hurts} />
                </span>
              ))}
          </Entry>
        );
      })}
      {hurting.map((principle) => (
        <Entry key={principle.id} principle={principle}>
          <span>Hurts {personOf(hurtOf(principle))} here</span>
          <span>
            Starts with <SpotLink icp={icp} spot={startOf(principle)} />
          </span>
        </Entry>
      ))}
    </ul>
  );
}

function Entry({ principle, children }: { principle: PrincipleBasis; children: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-step-1">
      <Link
        href={`/principles/${principle.id}`}
        className="rounded-sm text-ui text-pretty wrap-anywhere underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {principle.statement}
      </Link>
      <div className="flex flex-col text-caption text-pretty wrap-anywhere text-muted-foreground">{children}</div>
      <Basis principle={principle} />
    </li>
  );
}

/** The other end of a problem, and the way there. */
function SpotLink({ icp, spot }: { icp: Icp; spot: Spot }) {
  const person = icp.people.find(({ id }) => id === spot.personId)?.name;
  const step = icp.journeys.flatMap(({ steps }) => steps).find(({ id }) => id === spot.stepId)?.name;
  return (
    <a
      href={`#${spot.stepId ?? spot.personId ?? "company"}`}
      className="rounded-sm text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {[person ?? (step ? null : "the whole company"), step && `at “${step}”`].filter(Boolean).join(" ")}
    </a>
  );
}
