import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { prefersReducedMotion } from './motion';

/**
 * "Show me this one": a request, made just before navigating (a notification in the bell), for one item on the next
 * page to glide into view and light up. The item picks it up when it appears, which may be after its data loads, so
 * the request waits, but only for SPOTLIGHT_WAIT_MS: one never picked up doesn't fire later by surprise.
 */
export const SPOTLIGHT_WAIT_MS = 10_000;
/** How long the item stays lit. */
export const SPOTLIGHT_MS = 2_600;

interface Request {
  id: string;
  at: number;
}

let request: Request | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Ask for the item with this id (e.g. a supply item's) to be brought into view and lit on the page it's on. */
export function requestSpotlight(id: string): void {
  request = { id, at: Date.now() };
  emit();
}

/** The id still waiting to be shown, if any (e.g. so a collapsed list can open to show it). */
export function useSpotlightRequest(): string | null {
  return useSyncExternalStore(subscribe, () =>
    request && Date.now() - request.at < SPOTLIGHT_WAIT_MS ? request.id : null,
  );
}

/**
 * For one item: when it's the one asked for, takes the request, scrolls the item to the middle of the screen
 * (smoothly, after the page has had a moment to settle, and once more if what loaded above it pushed it away), and
 * reports it lit for SPOTLIGHT_MS. Put `ref` on the item's element.
 */
export function useSpotlight<T extends HTMLElement>(id: string): { ref: React.RefObject<T | null>; lit: boolean } {
  const ref = useRef<T>(null);
  const wanted = useSpotlightRequest() === id;
  const [lit, setLit] = useState(false);
  // Asked for: light up straight away (React's "adjust state while rendering"; the effect below takes the request).
  if (wanted && !lit) setLit(true);

  useEffect(() => {
    if (!lit) return;
    if (request?.id === id) {
      request = null;
      emit();
    }
    const el = ref.current;
    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
    const toMiddle = () => el?.scrollIntoView?.({ behavior, block: 'center' });
    const offMiddle = () => {
      if (!el) return false;
      const box = el.getBoundingClientRect();
      return Math.abs(box.top + box.height / 2 - window.innerHeight / 2) > 48;
    };
    const first = setTimeout(toMiddle, 180);
    const again = setTimeout(() => offMiddle() && toMiddle(), 1_000);
    const off = setTimeout(() => setLit(false), SPOTLIGHT_MS);
    return () => {
      clearTimeout(first);
      clearTimeout(again);
      clearTimeout(off);
    };
  }, [lit, id]);

  return { ref, lit };
}
