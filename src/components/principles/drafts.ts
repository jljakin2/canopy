"use client";

import { unstable_rethrow } from "next/navigation";
import { useCallback, useMemo, useState, useSyncExternalStore, useTransition } from "react";

import { noAnswer } from "@/lib/data/no-answer";
import type { Result } from "@/lib/data/types";

// Words being written are kept in the browser until they are saved, so a
// reload, a closed tab or an expired session does not lose them. Each tab keeps
// its own in sessionStorage, so two tabs on one form do not mix; localStorage
// holds the last one written, for a tab that was closed.

const drafts = new Map<string, string | null>();
const listeners = new Set<() => void>();

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function read(key: string): string | null {
  if (!drafts.has(key)) {
    try {
      drafts.set(key, sessionStorage.getItem(key) ?? localStorage.getItem(key));
    } catch {
      drafts.set(key, null);
    }
  }
  return drafts.get(key) ?? null;
}

/** `lasting` is false for a field that is only open: with nothing typed in it, it need not outlive the tab. */
export function write(key: string, value: string | null, lasting = true) {
  const last = read(key);
  drafts.set(key, value);
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
    if (value !== null && lasting) localStorage.setItem(key, value);
    // Another tab's words are not this one's to remove.
    else if (localStorage.getItem(key) === last) localStorage.removeItem(key);
  } catch {
    // Storage is full or turned off: the draft still lives as long as the page.
  }
  for (const listener of listeners) listener();
}

/** `id` is for the thing being written, so that sending it again after a lost answer never makes a second one. */
type Kept<T> = { id: string; value: T };

const keptAt = <T,>(key: string) => {
  const raw = read(key);
  return raw === null ? null : (JSON.parse(raw) as Kept<T>);
};

function keep<T>(key: string, value: T, id = keptAt<T>(key)?.id ?? crypto.randomUUID()) {
  write(key, JSON.stringify({ id, value }));
}

/** `name` must hold an id only this person has, such as their own or a row's. */
export function useDraft<T>(name: string, initial: T) {
  const key = `canopy-draft:${name}`;
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const kept = useMemo(() => (raw === null ? null : (JSON.parse(raw) as Kept<T>)), [raw]);
  const change = useCallback((value: T) => keep(key, value), [key]);
  const clear = useCallback(() => write(key, null), [key]);
  /** Gives the words a new id, once the old one is known to be used. */
  const renew = () => {
    const now = keptAt<T>(key);
    if (now) keep(key, now.value, crypto.randomUUID());
  };
  /** Clears what was saved. More typed since it was sent stays, as something new. */
  const sent = (value: T) => {
    if (JSON.stringify(keptAt<T>(key)?.value) === JSON.stringify(value)) clear();
    else renew();
  };
  /** Changes the draft as it is now, for use after a wait. */
  const revise = (next: (value: T) => T) => {
    const now = keptAt<T>(key);
    if (now) change(next(now.value));
  };
  return { value: kept?.value ?? initial, id: kept?.id, started: kept !== null, change, clear, renew, sent, revise };
}

/** False on the server and for the first paint, before drafts can be read. */
export function useInBrowser() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/** Runs a write and holds what went wrong, a lost connection included. `earlier` is for a refusal that says so. */
export function useSave() {
  const [saving, start] = useTransition();
  const [problem, setProblem] = useState<React.ReactNode>(null);
  const save = <T,>(write: () => Promise<Result<T>>, then?: (value: T) => void, earlier?: () => React.ReactNode) => {
    setProblem(null);
    start(async () => {
      try {
        const result = await write();
        if (result.ok) then?.(result.value);
        else setProblem((result.earlier && earlier?.()) || result.error);
      } catch (error) {
        unstable_rethrow(error);
        setProblem(noAnswer);
      }
    });
  };
  return { saving, problem, save };
}
