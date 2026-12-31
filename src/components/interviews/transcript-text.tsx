import { memo } from "react";

import { CustomerWords } from "@/components/evidence/quote";
import { cn } from "@/lib/utils";

import { cut, type Placed, type Turn } from "./transcript";

const none: Placed[] = [];

/**
 * The transcript as it is stored: every character of the body is on the page,
 * once and in order, which is what makes a selection's place exact
 * (selection.ts). Speakers and times are set apart by style alone.
 */
export const TranscriptText = memo(function TranscriptText({
  body,
  turns,
  kept,
  chosen,
}: {
  body: string;
  turns: Turn[];
  kept: Placed[];
  chosen: string | null;
}) {
  const named = turns.some((turn) => turn.name);
  return (
    <>
      <Unseen text={body.slice(0, turns[0]?.from ?? body.length)} />
      {turns.map((turn, index) => {
        const to = turns[index + 1]?.from ?? body.length;
        const inside = kept.filter((piece) => piece.from < to && piece.to > turn.from);
        return (
          <Paragraph
            key={turn.from}
            body={body}
            turn={turn}
            to={to}
            named={named}
            kept={inside.length > 0 ? inside : none}
            chosen={inside.some(({ id }) => id === chosen) ? chosen : null}
          />
        );
      })}
    </>
  );
});

const Paragraph = memo(function Paragraph({
  body,
  turn,
  to,
  named,
  kept,
  chosen,
}: {
  body: string;
  turn: Turn;
  to: number;
  named: boolean;
  kept: Placed[];
  chosen: string | null;
}) {
  const marked = (from: number, end: number) => <Marked body={body} from={from} to={end} kept={kept} chosen={chosen} />;
  return (
    <div className={cn(named && "@2xl:grid @2xl:grid-cols-[10rem_minmax(0,1fr)] @2xl:gap-x-step-4")}>
      <div className={cn("text-ui wrap-anywhere text-muted-foreground @2xl:pt-1 @2xl:text-end", !turn.name && "tabular-nums")}>
        <bdi>
          {turn.name ? (
            <>
              {marked(turn.from, turn.name.from)}
              <span className="font-medium text-foreground">{marked(turn.name.from, turn.name.to)}</span>
              {marked(turn.name.to, turn.wordsFrom)}
            </>
          ) : (
            marked(turn.from, turn.wordsFrom)
          )}
        </bdi>
      </div>
      <div dir="auto" className="max-w-measure text-quote">
        <CustomerWords>{marked(turn.wordsFrom, turn.wordsTo)}</CustomerWords>
      </div>
      <Unseen text={body.slice(turn.wordsTo, to)} />
    </div>
  );
});

/** Blank lines between paragraphs: shown as space, and still counted. */
function Unseen({ text }: { text: string }) {
  return text && <span className="hidden">{text}</span>;
}

function Marked({ body, from, to, kept, chosen }: { body: string; from: number; to: number; kept: Placed[]; chosen: string | null }) {
  return cut(from, to, kept).map((run) => {
    const text = body.slice(run.from, run.to);
    if (run.ids.length === 0) return text;
    return (
      <mark
        key={run.from}
        data-pieces={run.ids.join(" ")}
        className={cn(
          "box-decoration-clone rounded-xs bg-foreground/12 text-inherit",
          run.ids.length > 1 && "bg-foreground/22",
          chosen && run.ids.includes(chosen) && "bg-foreground/22 underline decoration-foreground decoration-2 underline-offset-4",
        )}
      >
        {text}
      </mark>
    );
  });
}
