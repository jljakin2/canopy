"use client";

import { useEffect, useEffectEvent, useRef } from "react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

import { focusBox, inOverlay, isTyping, useKeys, useModifier } from "./use-keys";

/**
 * One question and its answer. Enter continues, and Command or Control with
 * Enter does so from inside a box.
 */
export function Question({
  title,
  note,
  focus,
  submit,
  typed = false,
  saving,
  error,
  onSubmit,
  aside,
  children,
}: {
  title: string;
  /** What someone must know before answering. */
  note?: string;
  /** Whether the reader has just come here from the question before. */
  focus: boolean;
  /** The button's label. */
  submit: string;
  /** Whether the answer is written in a box, where Enter starts a new line. */
  typed?: boolean;
  saving: boolean;
  error?: string;
  /** `byKey` is true when Enter asked, and false when the button did. */
  onSubmit: (byKey: boolean) => void;
  /** Another way out, beside the button. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const modifier = useModifier();

  // Only on arrival: a question is a new component each time.
  const arrive = useEffectEvent(() => {
    if (!focus) return;
    heading.current?.focus();
    if (typed) focusBox(form.current?.querySelector("textarea") ?? null);
  });
  useEffect(() => arrive(), []);

  useKeys((event) => {
    if (event.key !== "Enter" || event.repeat || event.shiftKey || inOverlay(event.target)) return;
    const withModifier = event.metaKey || event.ctrlKey;
    if (!withModifier && (isTyping(event.target) || isControl(event.target))) return;
    event.preventDefault();
    form.current?.requestSubmit();
  });

  return (
    <form
      ref={form}
      noValidate
      className="@container flex flex-col gap-step-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit((event.nativeEvent as SubmitEvent).submitter === null);
      }}
    >
      <div className="flex flex-col gap-step-1">
        <h2 ref={heading} tabIndex={-1} className="text-body font-medium text-balance outline-none">
          {title}
        </h2>
        {note && <p className="text-ui text-pretty text-muted-foreground">{note}</p>}
      </div>
      {children}
      <FieldError>{error}</FieldError>
      <div className="flex flex-wrap items-center gap-step-2">
        <Button type="submit" size="tap" aria-disabled={saving}>
          {saving ? "Saving" : submit}
          <KeyHint>{typed ? `${modifier} ↵` : "↵"}</KeyHint>
        </Button>
        {aside}
      </div>
    </form>
  );
}

/** Whether Enter already means something where it was pressed. */
function isControl(target: EventTarget | null) {
  return target instanceof Element && target.closest("a, button, input:not([type=radio]), [role=checkbox]") !== null;
}

/**
 * Takes the reader to a box still to be filled. Says why only when they asked
 * by the button, or are in it already: Enter on its own just means "go on".
 */
export function askFor(boxId: string, reason: string, byKey: boolean, setError: (error?: string) => void) {
  const box = document.getElementById(boxId);
  setError(byKey && document.activeElement !== box ? undefined : reason);
  box?.focus();
}

/** A key, shown only where there is likely to be a keyboard. */
export function KeyHint({ children }: { children: React.ReactNode }) {
  return (
    <Kbd aria-hidden="true" className="pointer-coarse:hidden">
      {children}
    </Kbd>
  );
}

/** The key that chooses an answer, filled in once it is chosen. */
export function Key({ chosen, children }: { chosen: boolean; children: React.ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-5 shrink-0 place-items-center self-start rounded-sm border text-caption font-medium",
        chosen ? "border-transparent bg-primary text-primary-foreground" : "text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

/** One of a few answers, each with its own key. A radio button, so arrow keys and screen readers know it. */
export function Choice({
  name,
  hint,
  label,
  detail,
  checked,
  disabled,
  onChoose,
}: {
  name: string;
  /** The key that chooses it. */
  hint: string;
  label: React.ReactNode;
  detail?: string;
  checked: boolean;
  disabled?: boolean;
  onChoose: () => void;
}) {
  return (
    <label
      className={cn(
        "relative -mx-step-3 flex min-h-11 cursor-pointer items-baseline gap-step-3 rounded-lg px-step-3 py-step-2 text-ui transition-colors hover:bg-muted/50 has-checked:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50 md:min-h-9",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      <input
        type="radio"
        name={name}
        className="sr-only"
        checked={checked}
        disabled={disabled}
        aria-keyshortcuts={hint}
        onChange={onChoose}
      />
      <Key chosen={checked}>{hint}</Key>
      <span className="flex min-w-0 flex-1 flex-col gap-x-step-4 @lg:flex-row @lg:items-baseline">
        <span className={cn("font-medium wrap-anywhere", detail && "@lg:w-48 @lg:shrink-0")}>{label}</span>
        {detail && <span className="text-muted-foreground">{detail}</span>}
      </span>
    </label>
  );
}
