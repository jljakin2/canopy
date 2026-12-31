"use client";

import { unstable_rethrow } from "next/navigation";
import { useCallback, useMemo, useState, useSyncExternalStore, useTransition } from "react";

import type { Result } from "@/lib/data/types";

// Words being written are kept in the browser until they are saved, so a
// reload, a closed tab or an expired session does not lose them. Each tab keeps
// its own in sessionStorage, so two tabs on one form do not mix; localStorage
// holds the last one written, for a tab that was closed.

const drafts = new Map<string, string | null>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function read(key: string): string | null {
  if (!drafts.has(key)) {
    try {
      drafts.set(key, sessionStorage.getItem(key) ?? localStorage.getItem(key));
    } catch {
      drafts.set(key, null);
    }
  }
  return drafts.get(key) ?? null;
}

function write(key: string, value: string | null) {
  const last = read(key);
  drafts.set(key, value);
  try {
    if (value !== null) {
      sessionStorage.setItem(key, value);
      localStorage.setItem(key, value);
    } else {
      sessionStorage.removeItem(key);
      // Another tab's words are not this one's to remove.
      if (localStorage.getItem(key) === last) localStorage.removeItem(key);
    }
  } catch {
    // Storage is full or turned off: the draft still lives as long as the page.
  }
  for (const listener of listeners) listener();
}

/** `name` must hold an id only this person has, such as their own or a row's. */
export function useDraft<T>(name: string, initial: T) {
  const key = `canopy-draft:${name}`;
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const kept = useMemo(() => (raw === null ? null : (JSON.parse(raw) as T)), [raw]);
  const change = useCallback((value: T) => write(key, JSON.stringify(value)), [key]);
  const clear = useCallback(() => write(key, null), [key]);
  /** Clears what was saved, unless more has been typed since it was sent. */
  const sent = (value: T) => {
    if (read(key) === JSON.stringify(value)) clear();
  };
  /** Changes the draft as it is now, for use after a wait. */
  const revise = (next: (value: T) => T) => {
    const now = read(key);
    if (now !== null) change(next(JSON.parse(now) as T));
  };
  return { value: kept ?? initial, started: kept !== null, change, clear, sent, revise };
}

/** False on the server and for the first paint, before drafts can be read. */
export function useInBrowser() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

const notSaved = "Not saved. Check your connection and try again.";
/** For a write that makes something new, where trying again could make it twice. */
export const maybeSaved = "The connection dropped, so this may or may not have saved. Check the list before you try again.";

/** Runs a write and holds what went wrong. `lost` is what to say when no answer came back. */
export function useSave(lost = notSaved) {
  const [saving, start] = useTransition();
  const [problem, setProblem] = useState<string | null>(null);
  const save = <T,>(write: () => Promise<Result<T>>, then?: (value: T) => void) => {
    setProblem(null);
    start(async () => {
      try {
        const result = await write();
        if (result.ok) then?.(result.value);
        else setProblem(result.error);
      } catch (error) {
        unstable_rethrow(error);
        setProblem(lost);
      }
    });
  };
  return { saving, problem, save };
}
