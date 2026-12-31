"use client";

import { unstable_rethrow } from "next/navigation";
import { createContext, use, useCallback, useSyncExternalStore } from "react";

import { read, subscribe, write } from "@/components/principles/drafts";
import { noAnswer } from "@/lib/data/no-answer";
import type { Result } from "@/lib/data/types";

// What someone is typing on the Customers pages, as text under a key. It is kept
// where every other draft is, under the person's own id, until it is saved.

const Whose = createContext<string | null>(null);

/** Whose drafts these are. Goes around everything that keeps some. */
export function DraftsOf({ userId, children }: { userId: string; children: React.ReactNode }) {
  return <Whose value={userId}>{children}</Whose>;
}

/** Reads and writes this person's drafts from an event, whatever the key. */
export function useDrafts() {
  const userId = use(Whose);
  if (userId === null) throw new Error("There is no DraftsOf around this draft");
  const keyOf = useCallback((key: string) => `canopy-draft:${userId}:${key}`, [userId]);
  return {
    readDraft: useCallback((key: string) => read(keyOf(key)), [keyOf]),
    writeDraft: useCallback(
      (key: string, text: string | null, lasting?: boolean) => write(keyOf(key), text, lasting),
      [keyOf],
    ),
  };
}

/** The words under a key, or null when nothing is being written there. */
export function useDraft(key: string): [string | null, (text: string | null, lasting?: boolean) => void] {
  const { readDraft, writeDraft } = useDrafts();
  const text = useSyncExternalStore(
    subscribe,
    () => readDraft(key),
    () => null,
  );
  const change = useCallback(
    (next: string | null, lasting?: boolean) => writeDraft(key, next, lasting),
    [writeDraft, key],
  );
  return [text, change];
}

/** Puts the cursor at the end of a field as it opens. A field that reopens because it didn't save leaves focus where the person has taken it. */
export function focusField(field: HTMLInputElement | HTMLTextAreaElement | null) {
  const focused = document.activeElement;
  if (!field || (focused && focused !== document.body && !focused.closest("[role=menu]"))) return;
  field.focus();
  field.setSelectionRange(field.value.length, field.value.length);
}

/** A write whose lost connection is an answer like any other. */
export async function attempt<T>(
  write: () => Promise<Result<T>>,
  lost = noAnswer,
): Promise<Result<T>> {
  try {
    return await write();
  } catch (error) {
    // A redirect, such as to sign in again, travels as an error.
    unstable_rethrow(error);
    return { ok: false, error: lost };
  }
}
