"use client";

import { startTransition, useOptimistic, useState } from "react";

import { toast } from "@/components/ui/toast";
import type { Result } from "@/lib/data/types";

import { attempt } from "./drafts";
import type { Move } from "./item-menu";

/** A list that shows its new order at once, and goes back to the old one if that did not save. */
export function useOrder<T extends { id: string; name: string }>(items: T[], save: (ids: string[]) => Promise<Result>) {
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
