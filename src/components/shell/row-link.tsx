import Link from "next/link";

import { TableRow } from "@/components/ui/table";

/** A table row that opens something. Put one RowLink in its first cell. */
export function LinkedRow({ children }: { children: React.ReactNode }) {
  return <TableRow className="relative">{children}</TableRow>;
}

/** The row's name and its link, which the whole of a LinkedRow answers to. */
export function RowLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="font-medium text-pretty whitespace-normal outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
    >
      {children}
    </Link>
  );
}
