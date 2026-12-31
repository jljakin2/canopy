/** A part of an ICP's page. Its title steps back, so the people and journeys inside it lead. */
export function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    // Relative, so the words only a screen reader hears stay inside the part that scrolls.
    <section className="relative flex flex-col gap-step-4">
      <div className="flex min-h-7 items-center justify-between gap-step-3">
        <h2 className="text-ui text-muted-foreground">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
