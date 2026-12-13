import type React from "react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "kairali_single_key_shortcuts";

interface ShortcutContextValue {
  hasShortcuts: boolean;
  setHasShortcuts: (next: boolean) => void;
}

const ShortcutContext = createContext<ShortcutContextValue>({
  hasShortcuts: true,
  setHasShortcuts: () => {},
});

function readStoredShortcutPref(): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === null ? true : raw !== "false";
  } catch {
    return true;
  }
}

/** Global WCAG 2.1.4 control state for single-character shortcuts across every page. */
export function ShortcutProvider({ children }: { children: React.ReactNode }) {
  const [hasShortcuts, setHasShortcutsState] = useState<boolean>(readStoredShortcutPref);

  const setHasShortcuts = useCallback((next: boolean) => {
    setHasShortcutsState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Ignore storage access errors in restricted frames.
    }
  }, []);

  return (
    <ShortcutContext.Provider value={{ hasShortcuts, setHasShortcuts }}>
      {children}
    </ShortcutContext.Provider>
  );
}

export function useShortcutSettings(): ShortcutContextValue {
  return useContext(ShortcutContext);
}

/** Prevent row Enter shortcuts from hijacking buttons, links, switches, tabs, or form inputs. */
export function isInteractiveFocusTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== "function") return false;
  return Boolean(
    el.closest(
      "button, a, input, textarea, select, [role='button'], [role='link'], [role='switch'], [role='tab'], [role='radio'], [role='menuitem'], [contenteditable='true']",
    ) || el.isContentEditable,
  );
}

/**
 * Listen for Enter only when focus rests outside interactive controls so native WCAG 2.1.1
 * keyboard activation on buttons, links, switches, and tabs never gets defaultPrevented.
 */
export function useRowEnterShortcut(onEnter: () => void, isDisabled: boolean): void {
  const callbackRef = useRef(onEnter);
  callbackRef.current = onEnter;

  useEffect(() => {
    if (isDisabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "Enter" ||
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }
      if (
        isInteractiveFocusTarget(event.target) ||
        isInteractiveFocusTarget(document.activeElement)
      ) {
        return;
      }
      event.preventDefault();
      callbackRef.current();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDisabled]);
}
