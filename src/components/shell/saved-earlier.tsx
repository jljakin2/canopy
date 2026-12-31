import Link from "next/link";

/** After a lost answer the words were changed, and what was sent first turns out to be saved. */
export function SavedEarlier({ href }: { href: string }) {
  return (
    <>
      An earlier version of this was saved.{" "}
      <Link
        href={href}
        className="rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Open it
      </Link>
      , or save again to keep this one as well.
    </>
  );
}
