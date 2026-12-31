"use client";

import { GripVerticalIcon } from "lucide-react";
import { startTransition, useOptimistic, useState } from "react";

import { toast } from "@/components/ui/toast";
import { isBet } from "@/lib/data/principles";
import type { PrincipleBasis, Result, Spine } from "@/lib/data/types";
import { orderSteps } from "@/lib/data/writes";
import { cn } from "@/lib/utils";

import { addJourney, addStep, orderJourneys, remove, rename } from "./actions";
import { AddInline } from "./add-inline";
import { AddPrinciple } from "./add-principle";
import { attempt } from "./drafts";
import { EditInPlace, nameKey, startEditing } from "./edit-in-place";
import { ItemMenu, type Move } from "./item-menu";
import { PrincipleList, principlesAt } from "./principle-list";
import { Section } from "./section";

type Icp = Spine[number];
type Journey = Icp["journeys"][number];
type Step = Journey["steps"][number];

/** A list that shows its new order at once, and goes back to the old one if that did not save. */
function useOrder<T extends { id: string; name: string }>(items: T[], save: (ids: string[]) => Promise<Result>) {
  const [shown, show] = useOptimistic(items);
  const [said, say] = useState("");

  function move(id: string, to: number) {
    const from = shown.findIndex((item) => item.id === id);
    if (to === from || to < 0 || to >= shown.length) return;
    const next = shown.toSpliced(from, 1).toSpliced(to, 0, shown[from]);
    startTransition(async () => {
      show(next);
      const result = await attempt(
        () => save(next.map((item) => item.id)),
        "The order didn't change. Check your connection and try again.",
      );
      if (result.ok) startTransition(() => say(`${shown[from].name} is now ${to + 1} of ${next.length}`));
      else toast.add({ title: result.error, type: "error" });
    });
  }

  const moves = (index: number, back: string, on: string): Move[] => [
    { label: back, to: () => move(shown[index].id, index - 1), disabled: index === 0 },
    { label: on, to: () => move(shown[index].id, index + 1), disabled: index === shown.length - 1 },
  ];

  return {
    shown,
    move,
    moves,
    announcement: (
      <p role="status" className="sr-only">
        {said}
      </p>
    ),
  };
}

export function Journeys({ icp, principles }: { icp: Icp; principles: PrincipleBasis[] }) {
  const { shown, moves, announcement } = useOrder(icp.journeys, (ids) => orderJourneys(icp.id, ids));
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
        add={(name) => addJourney(icp.id, name)}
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
  const { shown, move, moves: stepMoves, announcement } = useOrder(journey.steps, (ids) => orderSteps(journey.id, ids));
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
            save={(name) => rename("journeys", journey.id, name)}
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
      </div>
      {announcement}
      <div className="-mx-step-4 overflow-x-auto px-step-4 pb-step-3 md:-mx-step-5 md:px-step-5">
        <ol
          className="flex flex-col gap-step-5 md:w-max md:min-w-full md:flex-row"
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
          <li className="md:w-76 md:pt-step-3">
            <AddInline
              draftKey={`add-step:${journey.id}`}
              action="Add step"
              label={journey.steps.length === 0 ? "What happens first?" : "What happens next?"}
              example={journey.steps.length === 0 ? "Machine comes back through the gate" : undefined}
              add={(name) => addStep(icp.id, journey.id, name)}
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
  const at = { personId: null, stepId: step.id };
  const { starting, hurting } = principlesAt(principles, at);
  const known = [...starting, ...hurting];
  const guessed = known.every(isBet);

  return (
    <li
      id={step.id}
      onDragOver={onDragOver}
      className={cn(
        "group/step relative flex min-w-0 scroll-mx-step-5 scroll-mt-step-5 flex-col gap-step-3 border-t-2 pt-step-3 md:w-76",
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
              save={(name) => rename("steps", step.id, name)}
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
