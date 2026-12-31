import { Evidence } from "@/components/evidence/quote";

import type { Held } from "./read";

/** The piece itself, in full, linked to its place in the interview. */
export function HeldEvidence({ held: { piece } }: { held: Held }) {
  return (
    <Evidence
      kind={piece.kind}
      text={piece.text}
      speaker={piece.speaker}
      account={piece.account_name}
      happenedOn={piece.happened_on}
      source={{ id: piece.source_id, title: piece.source_title }}
      pieceId={piece.id}
    />
  );
}
