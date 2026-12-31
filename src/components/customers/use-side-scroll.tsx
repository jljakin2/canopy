"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Seen = { before: boolean; after: boolean; first: number; last: number };

const everything: Seen = { before: false, after: false, first: 0, last: 0 };

/**
 * A row of columns that can be wider than the window. When it is, its cut edge
 * fades, and `nav` says how much of it is in view and moves along it. The row
 * goes straight inside the element that gets `scroller`; each column that
 * counts has `data-column`. On a phone the columns stack and nothing scrolls.
 */
export function useSideScroll(noun: string, total: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [{ before, after, first, last }, setSeen] = useState(everything);

  useEffect(() => {
    const box = ref.current!;
    const measure = () => {
      const { left, right } = box.getBoundingClientRect();
      const at = Math.abs(box.scrollLeft);
      const before = at > 1;
      const after = at + box.clientWidth < box.scrollWidth - 1;
      const inView = [...box.querySelectorAll("[data-column]")].flatMap((column, index) => {
        const edges = column.getBoundingClientRect();
        return edges.left >= left - 1 && edges.right <= right + 1 ? [index + 1] : [];
      });
      const next = before || after ? { before, after, first: inView[0] ?? 0, last: inView.at(-1) ?? 0 } : everything;
      setSeen((seen) => (JSON.stringify(seen) === JSON.stringify(next) ? seen : next));
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(box);
    if (box.firstElementChild) sizes.observe(box.firstElementChild);
    box.addEventListener("scroll", measure, { passive: true });
    return () => {
      sizes.disconnect();
      box.removeEventListener("scroll", measure);
    };
  }, [total]);

  const move = (by: 1 | -1) => {
    const box = ref.current!;
    const forwards = getComputedStyle(box).direction === "rtl" ? -by : by;
    box.scrollBy({ left: forwards * box.clientWidth * 0.75 });
  };

  return {
    scroller: {
      ref,
      className: cn(
        "-mx-step-4 overflow-x-auto px-step-4 motion-safe:scroll-smooth md:-mx-step-5 md:scroll-px-step-7 md:px-step-5",
        before && "mask-l-from-[calc(100%-6rem)]",
        after && "mask-r-from-[calc(100%-6rem)]",
      ),
    },
    nav: (before || after) && (
      <div className="flex shrink-0 items-center gap-step-1">
        {last > 0 && (
          <span className="pe-step-1 text-ui text-muted-foreground tabular-nums">
            {first === last ? first : `${first}–${last}`} of {total}
          </span>
        )}
        <Button
          variant="outline"
          size="icon-sm"
          className="pointer-coarse:size-11"
          aria-label={`Earlier ${noun}`}
          disabled={!before}
          focusableWhenDisabled
          onClick={() => move(-1)}
        >
          <ChevronLeftIcon className={cn(!before && "opacity-50")} aria-hidden="true" />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          className="pointer-coarse:size-11"
          aria-label={`Later ${noun}`}
          disabled={!after}
          focusableWhenDisabled
          onClick={() => move(1)}
        >
          <ChevronRightIcon className={cn(!after && "opacity-50")} aria-hidden="true" />
        </Button>
      </div>
    ),
  };
}
