/** A part of an ICP's page. Its title steps back, so the people and journeys inside it lead. */
export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    // Relative, so the words only a screen reader hears stay inside the part that scrolls.
    <section className="relative flex flex-col gap-step-4">
      <h2 className="text-ui text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}
