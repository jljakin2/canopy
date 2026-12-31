"use client";

import { EllipsisIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FieldError } from "@/components/ui/field";
import type { Result } from "@/lib/data/types";

import { useSave } from "./drafts";

/** The bar's menu on a page about one thing: deleting it, or why it can't be. */
export function DeleteMenu({
  thing,
  goes,
  kept,
  remove,
  back,
}: {
  thing: string;
  /** What is deleted with it, in a sentence. */
  goes: string;
  /** Why it can't be deleted, when it can't. */
  kept?: string;
  remove: () => Promise<Result>;
  /** Where to go afterwards. */
  back: string;
}) {
  const [open, setOpen] = useState(false);
  const { saving, problem, save } = useSave();
  const router = useRouter();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="max-md:size-11" aria-label="More" />}>
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onClick={() => setOpen(true)}>
            Delete {thing}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{kept ? `This ${thing} can't be deleted` : `Delete this ${thing}?`}</AlertDialogTitle>
            <AlertDialogDescription>{kept ?? goes}</AlertDialogDescription>
          </AlertDialogHeader>
          {problem && <FieldError>{problem}</FieldError>}
          <AlertDialogFooter>
            <AlertDialogCancel>{kept ? "Close" : "Cancel"}</AlertDialogCancel>
            {!kept && (
              <Button variant="destructive" disabled={saving} onClick={() => save(remove, () => router.replace(back))}>
                Delete {thing}
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
