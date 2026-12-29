/**
 * How much moves by itself. html[data-motion] is "full" or "less". The script in
 * app/layout.tsx sets it before the first paint, from what the visitor chose at
 * the foot of the page or else from the settings of the system. The stylesheet
 * reads it too.
 */

const CHANGED = "motionchange";

export const calm = (): boolean => document.documentElement.dataset.motion === "less";

export function setCalm(less: boolean) {
  const choice = less ? "less" : "full";
  document.documentElement.dataset.motion = choice;
  try {
    localStorage.setItem("motion", choice);
  } catch {
    /* Storage can be blocked; the choice then lasts until the page closes. */
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** Calls back whenever that changes. Returns what stops it again. */
export function onCalm(change: () => void): () => void {
  window.addEventListener(CHANGED, change);
  return () => window.removeEventListener(CHANGED, change);
}
