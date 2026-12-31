import { Badge } from "@/components/ui/badge";
import { isBet } from "@/lib/data/principles";
import type { PrincipleBasis } from "@/lib/data/types";

/**
 * What a principle rests on: a bet, or the kinds of evidence under it and how
 * many customer companies it came from. Shown wherever a principle is.
 */
export function Basis({
  principle,
}: {
  principle: Pick<PrincipleBasis, "quotes" | "usage_facts" | "observations" | "accounts" | "contradictions">;
}) {
  const { quotes, usage_facts, observations, accounts, contradictions } = principle;
  const kinds = [quotes && "Customer words", usage_facts && "Usage", observations && "Our observation"].filter(
    (kind) => typeof kind === "string",
  );
  return (
    <span className="flex flex-wrap items-center gap-step-1 text-caption text-muted-foreground">
      {isBet(principle) ? (
        <Badge variant="outline">Bet</Badge>
      ) : (
        <>
          {kinds.map((kind) => (
            <Badge key={kind} variant="secondary">
              {kind}
            </Badge>
          ))}
          <span className="ps-step-1">
            {accounts === 0 ? "No customer named" : `${accounts} ${accounts === 1 ? "customer" : "customers"}`}
          </span>
        </>
      )}
      {contradictions > 0 && <span className="ps-step-1">Contradicted {contradictions === 1 ? "once" : `${contradictions} times`}</span>}
    </span>
  );
}
