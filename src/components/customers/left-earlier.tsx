import { Button } from "@/components/ui/button";

/** Under a field holding words typed earlier or in another tab, which nothing saves by itself. */
export function LeftEarlier({ onSave, onDiscard }: { onSave: () => void; onDiscard: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-step-2">
      <p className="text-ui font-normal text-pretty text-muted-foreground">Typed earlier and not saved.</p>
      <Button type="button" variant="outline" size="sm" onClick={onSave}>
        Save
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={onDiscard}>
        Discard
      </Button>
    </div>
  );
}
