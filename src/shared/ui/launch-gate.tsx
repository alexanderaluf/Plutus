import {
  useEffect,
  useState,
  useSyncExternalStore,
  type PropsWithChildren,
} from "react";

/**
 * Coordinates the launch animation with the first mount of the app's
 * screens. Mounting a whole screen blocks the UI thread for a moment; doing
 * it during the coin animation made Android skip half of it. So:
 *
 *   "launching" → the coin animates; screens are not mounted yet (data is
 *                 already loading in LocalDataProvider, above this gate).
 *   "mount-app" → the coin is minted; screens mount underneath it.
 *   "done"      → the launch screen has faded out.
 *
 * The gate opens on its own after GATE_FALLBACK_MS, so the app can never be
 * held back by the launch screen.
 */
export type LaunchPhase = "launching" | "mount-app" | "done";

const GATE_FALLBACK_MS = 2500;

let phase: LaunchPhase = "launching";
const phaseListeners = new Set<() => void>();
const mountedListeners = new Set<() => void>();
let appMounted = false;

export function getLaunchPhase() {
  return phase;
}

export function setLaunchPhase(next: LaunchPhase) {
  const order: LaunchPhase[] = ["launching", "mount-app", "done"];
  if (order.indexOf(next) <= order.indexOf(phase)) return;
  phase = next;
  for (const listener of [...phaseListeners]) listener();
}

function subscribePhase(listener: () => void) {
  phaseListeners.add(listener);
  return () => phaseListeners.delete(listener);
}

/** Calls `listener` once the gated screens have committed (or right away). */
export function onAppMounted(listener: () => void) {
  if (appMounted) {
    listener();
    return () => undefined;
  }
  mountedListeners.add(listener);
  return () => mountedListeners.delete(listener);
}

function notifyAppMounted() {
  if (appMounted) return;
  appMounted = true;
  for (const listener of [...mountedListeners]) listener();
  mountedListeners.clear();
}

export function useLaunchPhase() {
  return useSyncExternalStore(subscribePhase, getLaunchPhase, getLaunchPhase);
}

/**
 * Renders the app's screens once the launch animation allows it and the
 * bundled fonts are registered. Text drawn before its font is registered keeps
 * the system font until it re-renders. The fonts load from the app package
 * while the coin animates, so this adds no wait; a failed or slow load never
 * holds the app past GATE_FALLBACK_MS.
 */
export function LaunchAppGate({
  children,
  ready = true,
}: PropsWithChildren<{ ready?: boolean }>) {
  const current = useLaunchPhase();
  useEffect(() => {
    if (current !== "launching") return;
    const fallback = setTimeout(
      () => setLaunchPhase("mount-app"),
      GATE_FALLBACK_MS,
    );
    return () => clearTimeout(fallback);
  }, [current]);
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (ready || waited) return;
    const limit = setTimeout(() => setWaited(true), GATE_FALLBACK_MS);
    return () => clearTimeout(limit);
  }, [ready, waited]);
  if (current === "launching" || !(ready || waited)) return null;
  return (
    <>
      {children}
      <MountedSignal />
    </>
  );
}

/** Reports the first commit of the gated screens, two frames later. */
function MountedSignal() {
  const [reported, setReported] = useState(false);
  useEffect(() => {
    if (reported) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        setReported(true);
        notifyAppMounted();
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [reported]);
  return null;
}
