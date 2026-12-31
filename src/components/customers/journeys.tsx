"use client";

import { GripVerticalIcon } from "lucide-react";
import { useState } from "react";

import { isBet } from "@/lib/data/principles";
import type { PrincipleBasis, Spine } from "@/lib/data/types";
import { orderSteps } from "@/lib/data/writes";
import { cn } from "@/lib/utils";

import { addJourney, addStep, order, remove, rename } from "./actions";
import { AddInline } from "./add-inline";
import { AddPrinciple } from "./add-principle";
import { EditInPlace, nameKey, useStartEditing } from "./edit-in-place";
import { ItemMenu, type Move } from "./item-menu";
import { PrincipleList, principlesAt } from "./principle-list";
import { Section } from "./section";
import { useOrder } from "./use-order";
import { useSideScroll } from "./use-side-scroll";

type Icp = Spine[number];
type Journey = Icp["journeys"][number];
type Step = Journey["steps"][number];

export function Journeys({ icp, principles }: { icp: Icp; principles: PrincipleBasis[] }) {
  const { shown, moves, announcement } = useOrder(icp.journeys, (ids) => order("journeys", icp.id, ids));
  return (
    <Section title="Journeys">
      {announcement}
      {shown.map((journey, index) => (
        <JourneyRow
          key={journey.id}
          icp={icp}
          journey={journey}
          principles={principles}
          moves={moves(index, "Move up", "Move down")}
        />
      ))}
      <AddInline
        draftKey={`add-journey:${icp.id}`}
        action="Add journey"
        label="A job in their own life, start to finish"
        hint="One they would still do if you didn't exist, so not how they find, try or buy your product."
        example="Get a machine back and ready to rent again"
        add={(name, id) => addJourney(id, icp.id, name)}
      />
    </Section>
  );
}

function JourneyRow({
  icp,
  journey,
  principles,
  moves,
}: {
  icp: Icp;
  journey: Journey;
  principles: PrincipleBasis[];
  moves: Move[];
}) {
  const startEditing = useStartEditing();
  const { shown, move, moves: stepMoves, announcement } = useOrder(journey.steps, (ids) => orderSteps(journey.id, ids));
  const { scroller, nav } = useSideScroll("steps", shown.length);
  const [dragged, setDragged] = useState<string | null>(null);
  // The gap a dragged step would drop into, counted from before the first.
  const [gap, setGap] = useState<number | null>(null);
  const from = shown.findIndex(({ id }) => id === dragged);

  function drop() {
    if (dragged && gap !== null) move(dragged, gap > from ? gap - 1 : gap);
    setDragged(null);
    setGap(null);
  }

  return (
    <section aria-label={journey.name} className="flex flex-col gap-step-3 pb-step-5">
      <div className="flex items-center gap-step-3">
        <h3 className="min-w-0 max-md:flex-1">
          <EditInPlace
            draftKey={nameKey(journey.id)}
            label="Journey name"
            value={journey.name}
            save={(seen, name) => rename("journeys", journey.id, seen, name)}
            size="body"
          />
        </h3>
        <ItemMenu
          name={journey.name}
          noun="journey"
          rename={() => startEditing(nameKey(journey.id), journey.name)}
          moves={moves}
          goesWithIt="Its steps are deleted with it. Principles, quotes and notes on those steps are kept, but no longer say where in the journey they belong."
          remove={() => remove("journeys", journey.id)}
        />
        {nav && <div className="ms-auto">{nav}</div>}
      </div>
      {announcement}
      <div {...scroller}>
        <ol
          className="flex flex-col gap-step-5 pb-step-3 md:flex-row"
          onDragOver={(event) => dragged && event.preventDefault()}
          onDrop={drop}
        >
          {shown.map((step, index) => (
            <StepColumn
              key={step.id}
              icp={icp}
              step={step}
              number={index + 1}
              principles={principles}
              moves={stepMoves(index, "Move earlier", "Move later")}
              dropBefore={dragged !== null && gap === index}
              dropAfter={dragged !== null && gap === shown.length && index === shown.length - 1}
              isDragged={step.id === dragged}
              onDragStart={() => setDragged(step.id)}
              onDragEnd={() => {
                setDragged(null);
                setGap(null);
              }}
              onDragOver={(event) => {
                const { left, width } = event.currentTarget.getBoundingClientRect();
                if (dragged) setGap(event.clientX > left + width / 2 ? index + 1 : index);
              }}
            />
          ))}
          <li className="shrink-0 md:pt-step-3">
            <AddInline
              draftKey={`add-step:${journey.id}`}
              action="Add step"
              label={journey.steps.length === 0 ? "What happens first?" : "What happens next?"}
              example={journey.steps.length === 0 ? "Machine comes back through the gate" : undefined}
              add={(name, id) => addStep(id, icp.id, journey.id, name)}
            />
          </li>
        </ol>
      </div>
    </section>
  );
}

function StepColumn({
  icp,
  step,
  number,
  principles,
  moves,
  dropBefore,
  dropAfter,
  isDragged,
  onDragStart,
  onDragEnd,
  onDragOver,
}: {
  icp: Icp;
  step: Step;
  number: number;
  principles: PrincipleBasis[];
  moves: Move[];
  dropBefore: boolean;
  dropAfter: boolean;
  isDragged: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDragOver: React.DragEventHandler<HTMLLIElement>;
}) {
  const startEditing = useStartEditing();
  const at = { personId: null, stepId: step.id };
  const { starting, hurting } = principlesAt(principles, at);
  const known = [...starting, ...hurting];
  const guessed = known.every(isBet);

  return (
    <li
      id={step.id}
      data-column
      onDragOver={onDragOver}
      className={cn(
        "group/step relative flex min-w-0 scroll-mx-step-5 scroll-mt-step-5 flex-col gap-step-3 border-t-2 pt-step-3 target:bg-muted/50 md:max-w-76 md:min-w-58 md:flex-1",
        // The journey's line is solid only where something holds it up.
        guessed ? "border-dashed" : "border-muted-foreground",
        isDragged && "opacity-50",
      )}
    >
      {(dropBefore || dropAfter) && (
        <span
          aria-hidden="true"
          className={cn("absolute inset-y-0 w-0.5 bg-foreground", dropBefore ? "-inset-s-step-3" : "-inset-e-step-3")}
        />
      )}
      <div className="flex flex-col">
        <div className="flex items-start gap-step-2">
          <span
            aria-hidden="true"
            draggable
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", step.name);
              const column = event.currentTarget.closest("li");
              if (column) event.dataTransfer.setDragImage(column, 0, 0);
              onDragStart();
            }}
            onDragEnd={onDragEnd}
            className="flex h-7 w-step-4 shrink-0 cursor-grab items-center text-caption text-muted-foreground tabular-nums"
          >
            <span className="md:group-hover/step:hidden">{number}</span>
            <GripVerticalIcon className="hidden size-4 md:group-hover/step:block" />
          </span>
          <h4 className="min-w-0 flex-1">
            <EditInPlace
              draftKey={nameKey(step.id)}
              label="Step name"
              value={step.name}
              save={(seen, name) => rename("steps", step.id, seen, name)}
            />
          </h4>
          <ItemMenu
            name={step.name}
            noun="step"
            rename={() => startEditing(nameKey(step.id), step.name)}
            moves={moves}
            goesWithIt="Principles, quotes and notes on it are kept, but no longer say which step they belong to."
            remove={() => remove("steps", step.id)}
          />
        </div>
        {guessed && (
          <p className="ps-step-5 text-caption text-pretty text-muted-foreground">
            {known.length === 0 ? "Nothing known here yet" : "Only bets here"}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-step-3 ps-step-5">
        <PrincipleList icp={icp} principles={principles} at={at} />
        <AddPrinciple icp={icp} stepId={step.id} at={step.name} />
      </div>
    </li>
  );
}
