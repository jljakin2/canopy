"use client";

import { useLayoutEffect, useState, useTransition } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { Result } from "@/lib/data/types";
import { cn } from "@/lib/utils";

/** A quiet button that says what goes, asks, and stays open with the reason when it did not work. */
export function ConfirmDelete({
  label,
  describedBy,
  disabled,
  className,
  title,
  action,
  onDelete,
  children,
}: {
  label: string;
  /** What the button is about, when there are several alike. */
  describedBy?: string;
  disabled?: boolean;
  className?: string;
  title: string;
  /** The button that does it, naming what it does. */
  action: string;
  onDelete: () => Promise<Result>;
  /** What goes with it, and what stays. */
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, startDeleting] = useTransition();

  // A page left behind keeps its state: coming back must not find the question still open.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (deleting) return;
        setError(null);
        setOpen(next);
      }}
    >
      <AlertDialogTrigger
        render={<Button variant="ghost" className={cn("max-md:h-11", className)} />}
        aria-describedby={describedBy}
        disabled={disabled}
      >
        {label}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{children}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-ui text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting} className="max-md:h-11">
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={deleting}
            className="max-md:h-11"
            onClick={() =>
              startDeleting(async () => {
                const result = await onDelete();
                if (result.ok) setOpen(false);
                else setError(result.error);
              })
            }
          >
            {deleting && <Spinner data-icon="inline-start" />}
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
