/**
 * What a mouse, a pen or a finger does to a picture. A finger has to share it
 * with the page: a swipe up or down scrolls, while a tap, a swipe to the side
 * and a finger that rests for a moment take hold of the picture.
 */

const REST = 160; // how long a finger rests before it takes hold, ms
const TAP = 90; // a tap counts as holding for this long, ms
const SLOP = 7; // how far a finger strays before it is on its way somewhere, CSS pixels

type Place = [number, number]; // CSS pixels from the upper left corner of the picture

export type Hand = {
  /** Whether a finger takes hold here at once. From such a place it does not scroll the page. */
  holds?: (...at: Place) => boolean;
  /** Tell `move` of every place on the way, not only of one for each frame: somebody is drawing. */
  fine?: boolean;
  down: (...at: Place) => void;
  move: (...at: Place) => void;
  up: () => void;
  /** Where a mouse is while none of its buttons is pressed, and null once it has left. */
  hover?: (at: Place | null) => void;
};

/** Tells the hand's story to a picture until the returned function is called. */
export function follow(el: HTMLElement, hand: Hand): () => void {
  let finger: { id: number; from: Place; timer: ReturnType<typeof setTimeout> } | null = null; // nobody knows yet what it wants
  let held: number | null = null; // the pointer that has taken hold
  let tap: ReturnType<typeof setTimeout> | undefined;

  const place = (e: PointerEvent): Place => {
    const { left, top } = el.getBoundingClientRect();
    return [e.clientX - left, e.clientY - top];
  };
  const take = (id: number, at: Place) => {
    clearTimeout(finger?.timer);
    finger = null;
    held = id;
    hand.down(...at);
  };
  const free = () => {
    clearTimeout(tap);
    if (held === null) return;
    held = null;
    hand.up();
  };

  const down = (e: PointerEvent) => {
    if (e.button > 0 || finger) return;
    if (held !== null) {
      if (tap === undefined) return; // a second finger changes nothing
      free();
    }
    tap = undefined;
    const [id, at] = [e.pointerId, place(e)];
    el.setPointerCapture(id);
    if (e.pointerType !== "touch" || hand.holds?.(...at)) take(id, at);
    else finger = { id, from: at, timer: setTimeout(() => take(id, at), REST) };
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId === held) {
      const way = (hand.fine && e.getCoalescedEvents?.()) || [];
      for (const p of way.length ? way : [e]) hand.move(...place(p));
      return;
    }
    const at = place(e);
    if (e.pointerId !== finger?.id) return e.pointerType === "mouse" ? hand.hover?.(at) : undefined;
    const { from, timer } = finger;
    const [across, along] = [Math.abs(at[0] - from[0]), Math.abs(at[1] - from[1])];
    if (Math.max(across, along) <= SLOP) return;
    if (across > along) {
      take(e.pointerId, from);
      hand.move(...at);
    } else {
      clearTimeout(timer); // the page scrolls
      finger = null;
    }
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId === held) return free();
    if (e.pointerId !== finger?.id) return;
    const { id, from, timer } = finger;
    clearTimeout(timer);
    finger = null;
    if (e.type === "pointercancel") return;
    take(id, from);
    tap = setTimeout(free, TAP);
  };
  const leave = (e: PointerEvent) => {
    if (e.pointerType === "mouse") hand.hover?.(null);
  };
  /* Once it has taken hold, a finger may go anywhere without moving the page. */
  const stay = (e: Event) => held !== null && e.cancelable && e.preventDefault();

  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("pointerleave", leave);
  el.addEventListener("contextmenu", stay);
  el.addEventListener("touchstart", stay, { passive: false });
  el.addEventListener("touchmove", stay, { passive: false });
  return () => {
    clearTimeout(finger?.timer);
    clearTimeout(tap);
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", up);
    el.removeEventListener("pointerleave", leave);
    el.removeEventListener("contextmenu", stay);
    el.removeEventListener("touchstart", stay);
    el.removeEventListener("touchmove", stay);
  };
}
