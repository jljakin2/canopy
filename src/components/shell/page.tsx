import Link from "next/link";

import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Every signed-in screen: a slim bar, then the content with the rest of the
 * window. Inside it use PageBody for a page that scrolls as one, or Panes for
 * regions side by side.
 */
export function Page({
  title,
  parent,
  titleInBar = true,
  actions,
  children,
}: {
  /** The page's name, its one h1. */
  title: string;
  /** The list this page came from, for a page about one thing. */
  parent?: { href: string; label: string };
  /** False when the content opens with its own h1, such as a principle's statement. */
  titleInBar?: boolean;
  /** Buttons at the bar's far end. */
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-step-2 border-b px-step-3 md:px-step-4">
        <SidebarTrigger className="max-md:size-11" />
        <div className="flex min-w-0 flex-1 items-center gap-step-2 text-ui">
          {parent && (
            <Link
              href={parent.href}
              className="shrink-0 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {parent.label}
            </Link>
          )}
          {parent && titleInBar && (
            <span aria-hidden="true" className="text-muted-foreground">
              /
            </span>
          )}
          {titleInBar && <h1 className="min-w-0 truncate font-medium">{title}</h1>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-step-2">{actions}</div>}
      </header>
      {children}
    </>
  );
}

// `relative` on everything that scrolls: sr-only text is placed absolutely, and
// would otherwise stretch the page outside its scroller.

/** Content that scrolls as one. `reading` holds text to a comfortable width; `full` is for tables and columns. */
export function PageBody({ width = "full", children }: { width?: "full" | "reading"; children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div
        className={cn(
          "flex w-full flex-1 flex-col gap-step-6 p-step-4 md:p-step-5",
          width === "reading" && "mx-auto max-w-3xl",
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** Regions side by side, each scrolling by itself. On a phone and a small tablet they follow one another. */
export function Panes({ children }: { children: React.ReactNode }) {
  return <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">{children}</div>;
}

const sideWidth = "lg:w-96 lg:shrink-0 2xl:w-120";
const paneWidths = {
  list: "border-b lg:w-80 lg:shrink-0 lg:border-e lg:border-b-0",
  main: "lg:min-w-0 lg:flex-1",
  side: cn("border-t lg:border-s lg:border-t-0", sideWidth),
};

/** One region of Panes. `list` for a queue, `main` for the thing itself, `side` for what goes with it. */
export function Pane({
  as,
  label,
  className,
  children,
}: {
  as: keyof typeof paneWidths;
  /** Names the region for a screen reader. */
  label: string;
  /** For layout, such as hiding the queue on a phone. */
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={label} className={cn("relative lg:min-h-0 lg:overflow-y-auto", paneWidths[as], className)}>
      {children}
    </section>
  );
}

/** The width of a side pane with nothing in it: plain margin, so that what is beside it stays still when the pane comes and goes. */
export function SideMargin({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("max-lg:hidden", sideWidth, className)} />;
}

/** A named part of a page. */
export function PageSection({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-step-3">
      <div className="flex flex-wrap items-end justify-between gap-step-3">
        <div className="flex min-w-0 flex-col gap-step-1">
          <h2 className="text-ui font-medium text-balance">{title}</h2>
          {description && <p className="text-ui text-pretty text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-step-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** Nothing here yet: what goes here, and the one next thing to do. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  /** A sentence or two on what to do next and why. */
  children: React.ReactNode;
  /** One button or link. */
  action?: React.ReactNode;
}) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}

/** A page while its data loads. */
export function PageSkeleton() {
  return (
    <>
      <div className="flex h-12 shrink-0 items-center gap-step-3 border-b px-step-4">
        <Skeleton className="size-5" />
        <Skeleton className="h-4 w-32" />
      </div>
      <div aria-busy="true" className="flex flex-col gap-step-3 p-step-5">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
      </div>
    </>
  );
}
