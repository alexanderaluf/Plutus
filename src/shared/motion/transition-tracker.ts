/**
 * Which stack transitions are running, so work that would block the UI thread
 * (mounting below-the-fold sections, heavy re-renders) can wait until the page
 * has arrived instead of stalling its animation. The root stack feeds it from
 * its `transitionStart` / `transitionEnd` events.
 */
const running = new Map<string, number>();
let waiting: (() => void)[] = [];

/** Longest a caller waits, in case a transition never reports its end. */
const MAX_WAIT_MS = 900;
/**
 * A transition older than this is treated as over: a route removed while it
 * animates (e.g. dismissing several pages) may never report its end.
 */
const STALE_AFTER_MS = 1500;

export function markTransitionStart(routeKey: string) {
  running.set(routeKey, Date.now());
}

export function markTransitionEnd(routeKey: string) {
  running.delete(routeKey);
  if (isTransitionRunning()) return;
  const callbacks = waiting;
  waiting = [];
  callbacks.forEach((callback) => callback());
}

export function isTransitionRunning() {
  const now = Date.now();
  for (const [key, startedAt] of running) {
    if (now - startedAt > STALE_AFTER_MS) running.delete(key);
  }
  return running.size > 0;
}

/**
 * Runs `callback` once no stack transition is running (at once if none is).
 * Returns a function that cancels it.
 */
export function runAfterTransitions(callback: () => void) {
  if (!isTransitionRunning()) {
    callback();
    return () => undefined;
  }
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    callback();
  };
  const timer = setTimeout(() => {
    waiting = waiting.filter((item) => item !== run);
    run();
  }, MAX_WAIT_MS);
  waiting.push(run);
  return () => {
    done = true;
    clearTimeout(timer);
    waiting = waiting.filter((item) => item !== run);
  };
}
