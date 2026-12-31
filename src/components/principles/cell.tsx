import { cn } from "@/lib/utils";

/** A table cell for rows whose text runs over several lines: everything starts at the top. */
export function Cell({ end, className, ...props }: React.ComponentProps<"td"> & { /** For numbers. */ end?: boolean }) {
  return <td className={cn("px-2 py-step-3 align-top", end && "text-end tabular-nums", className)} {...props} />;
}
