import type { DecisionKind, Outcome } from "@/lib/data/types";

export const outcomes: Record<Outcome, string> = { open: "Open", held: "Held", missed: "Missed" };
export const kinds: Record<DecisionKind, string> = { product: "Product", marketing: "Marketing" };
