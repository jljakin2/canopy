"use client";

import { EllipsisIcon } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import type { Result } from "@/lib/data/types";

import { attempt } from "./drafts";

export type Move = { label: string; to: () => void; disabled: boolean };

/** Everything that can be done to an ICP, a person, a journey or a step. Deleting asks first. */
export function ItemMenu({
  name,
  noun,
  rename,
  moves = [],
  goesWithIt,
  remove,
}: {
  name: string;
  /** "step", as in "Delete step". */
  noun: string;
  rename: () => void;
  moves?: Move[];
  /** What deleting takes along and what it leaves. */
  goesWithIt: string;
  /** Left out when it cannot be deleted, which `goesWithIt` then explains. */
  remove?: () => Promise<Result>;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, startDeleting] = useTransition();
  const renaming = useRef(false);
  const place = useRef<HTMLDivElement>(null);
  // What follows this in its list: the next one, or the button that adds one.
  const following = useRef<Element | null>(null);

  // Deleting takes the menu away with the focus in it, so the focus goes on to what follows.
  useEffect(
    () => () => {
      const next = following.current;
      requestAnimationFrame(() => next?.querySelector("button")?.focus());
    },
    [],
  );

  return (
    <>
      <div ref={place} className="text-muted-foreground">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-sm" className="max-md:-my-step-2 max-md:size-11" aria-label={`Options for ${name}`} />}
          >
            <EllipsisIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-auto min-w-40"
            // Rename puts the cursor in the name. Anything else gives focus back to the button.
            finalFocus={() => {
              const toButton = !renaming.current;
              renaming.current = false;
              return toButton;
            }}
          >
            <DropdownMenuItem
              onClick={() => {
                renaming.current = true;
                rename();
              }}
            >
              Rename
            </DropdownMenuItem>
            {moves.map(({ label, to, disabled }) => (
              <DropdownMenuItem key={label} onClick={to} disabled={disabled}>
                {label}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setAsking(true)}>
              Delete…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <AlertDialog
        open={asking}
        onOpenChange={(open) => {
          setAsking(open);
          setError(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="wrap-anywhere">
              {remove ? `Delete “${name}”?` : `“${name}” can't be deleted yet`}
            </AlertDialogTitle>
            <AlertDialogDescription>{goesWithIt}</AlertDialogDescription>
          </AlertDialogHeader>
          {error && (
            <p role="alert" className="text-ui text-pretty text-destructive">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>{remove ? "Cancel" : "Close"}</AlertDialogCancel>
            {remove && (
              <Button
                variant="destructive"
                disabled={deleting}
                onClick={() =>
                  startDeleting(async () => {
                    setError(null);
                    const result = await attempt(remove, "Nothing was deleted. Check your connection and try again.");
                    if (!result.ok) return startDeleting(() => setError(result.error));
                    following.current = place.current?.closest("li, section")?.nextElementSibling ?? null;
                  })
                }
              >
                {deleting && <Spinner data-icon="inline-start" />}
                Delete {noun}
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
