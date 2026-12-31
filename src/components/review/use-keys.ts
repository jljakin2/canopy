import { useEffect, useEffectEvent, useSyncExternalStore } from "react";

const elsewhere = "[role=listbox], [role=menu], [role=dialog], [role=alertdialog]";
const typing = "textarea, select, input:not([type=radio]):not([type=checkbox]), [contenteditable], [role=combobox]";

/** Whether a key pressed here belongs to a box, a menu or a dialog and not to the page. */
export function isTyping(target: EventTarget | null) {
  return target instanceof Element && target.closest(`${typing}, ${elsewhere}`) !== null;
}

export function inOverlay(target: EventTarget | null) {
  return target instanceof Element && target.closest(elsewhere) !== null;
}

/** Listens for keys anywhere on the page while the component is on it. */
export function useKeys(onKey: (event: KeyboardEvent) => void) {
  const handle = useEffectEvent(onKey);
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (!event.defaultPrevented && !event.isComposing) handle(event);
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}

/** Plain keys that choose something, such as 1 to 4. Silent while typing. */
export function useChoiceKeys(choices: Record<string, (() => void) | undefined>) {
  useKeys((event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat || isTyping(event.target)) return;
    const choose = choices[event.key.toLowerCase()];
    if (!choose) return;
    event.preventDefault();
    choose();
  });
}

const never = () => () => {};

/** The key that goes with Enter while typing: Command on a Mac, Control elsewhere. */
export function useModifier() {
  return useSyncExternalStore(
    never,
    () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"),
    () => "⌘",
  );
}

/** Moves focus to a box, unless that would open a phone's keyboard over what is being read. */
export function focusBox(element: HTMLElement | null) {
  if (element && window.matchMedia("(pointer: fine)").matches) element.focus();
}

/** Whether the window has room for regions side by side, as Panes does. */
export function useWide() {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia("(min-width: 64rem)");
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(min-width: 64rem)").matches,
    () => true,
  );
}
