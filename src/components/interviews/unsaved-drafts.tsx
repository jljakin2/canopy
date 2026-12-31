"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import { onDraftsChange, readDrafts } from "./drafts";
import { kindNames } from "./words";

/** What was pasted or written here and never saved, so that nobody has to remember it. */
export function UnsavedDrafts({ userId }: { userId: string }) {
  // As one string, because a store must answer the same value until it changes.
  const list = useSyncExternalStore(
    onDraftsChange,
    () => JSON.stringify(readDrafts(userId).map(({ id, kind, title, company }) => ({ id, kind, title, company }))),
    () => "[]",
  );
  const drafts = JSON.parse(list) as { id: string; kind: keyof typeof kindNames; title: string; company: string }[];
  if (drafts.length === 0) return null;
  return (
    <section aria-label="Not saved yet" className="flex flex-col gap-step-1">
      <h2 className="text-ui font-medium">Not saved yet</h2>
      <ul>
        {drafts.map(({ id, kind, title, company }) => (
          <li key={id} className="relative flex flex-wrap items-baseline gap-x-step-3 border-b py-step-2 text-ui hover:bg-muted/50">
            <Link
              href={`/interviews/new#${id}`}
              className="wrap-anywhere outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {title.trim() || "No title"}
            </Link>
            <span className="text-muted-foreground">
              {[kindNames[kind], company.trim(), "only in this browser"].filter(Boolean).join(" · ")}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
