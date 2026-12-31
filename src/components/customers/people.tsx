"use client";

import type { PrincipleBasis, Spine } from "@/lib/data/types";

import { addPerson, describe, order, remove, rename } from "./actions";
import { AddInline } from "./add-inline";
import { AddPrinciple } from "./add-principle";
import { EditInPlace, nameKey, useStartEditing } from "./edit-in-place";
import { ItemMenu } from "./item-menu";
import { AtSteps, PrincipleList } from "./principle-list";
import { Section } from "./section";
import { useOrder } from "./use-order";
import { useSideScroll } from "./use-side-scroll";

/** What is true whatever step anyone is on: of the whole company, then of each person all day. */
export function People({ icp, principles }: { icp: Spine[number]; principles: PrincipleBasis[] }) {
  const startEditing = useStartEditing();
  const { shown, moves, announcement } = useOrder(icp.people, (ids) => order("people", icp.id, ids));
  const { scroller, nav } = useSideScroll("people", shown.length + 1);
  const column = "flex min-w-0 scroll-mt-step-5 flex-col gap-step-3 md:max-w-84 md:min-w-54 md:flex-1";
  return (
    <Section title="Who they are" aside={nav}>
      {announcement}
      <div {...scroller}>
        <ul className="flex flex-col gap-x-step-5 gap-y-step-6 md:flex-row">
          <li id="company" data-column className={column}>
            <div className="flex min-h-7 items-center max-md:min-h-11">
              <h3 className="py-step-1 text-ui font-medium">The whole company</h3>
            </div>
            <PrincipleList icp={icp} principles={principles} at={{ personId: null, stepId: null }} />
            <AddPrinciple icp={icp} at="the whole company" />
          </li>
          {shown.map((person, index) => (
            <li key={person.id} id={person.id} data-column className={column}>
              <div className="flex flex-col">
                <div className="flex items-start gap-step-3">
                  <h3 className="min-w-0 flex-1">
                    <EditInPlace
                      draftKey={nameKey(person.id)}
                      label="Name or role"
                      value={person.name}
                      save={(seen, name) => rename("people", person.id, seen, name)}
                    />
                  </h3>
                  <ItemMenu
                    name={person.name}
                    noun="person"
                    rename={() => startEditing(nameKey(person.id), person.name)}
                    moves={moves(index, "Move earlier", "Move later")}
                    goesWithIt="Principles, quotes and notes about them are kept, but no longer say who they are about."
                    remove={() => remove("people", person.id)}
                  />
                </div>
                <EditInPlace
                  draftKey={`day:${person.id}`}
                  label={`What a day is like for ${person.name}`}
                  value={person.description}
                  placeholder="What is their day like?"
                  save={(seen, text) => describe("people", person.id, seen, text)}
                  multiline
                  tone="quiet"
                />
              </div>
              <AtSteps icp={icp} principles={principles} personId={person.id} />
              <PrincipleList icp={icp} principles={principles} at={{ personId: person.id, stepId: null }} />
              <AddPrinciple icp={icp} personId={person.id} at={person.name} />
            </li>
          ))}
        </ul>
      </div>
      <AddInline
        draftKey={`add-person:${icp.id}`}
        action="Add person"
        label="Who works there?"
        hint={icp.people.length === 0 ? "Someone with their own day. A role is enough." : undefined}
        example="Yard worker"
        add={(name, id) => addPerson(id, icp.id, name)}
      />
    </Section>
  );
}
