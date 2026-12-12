import type { ViewInstance } from "react-native";

/** Where on screen (window coordinates) a page was opened from. */
export type TransitionOrigin = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** A recorded origin is only claimed by a route pushed this soon after it. */
const PENDING_TTL_MS = 800;
/** Routes remembered at once; older entries are dropped first. */
const MAX_REMEMBERED_ROUTES = 64;

let pending: { origin: TransitionOrigin; at: number } | null = null;
const routeOrigins = new Map<string, TransitionOrigin | null>();

/**
 * Transient UI state, never a record store: which icon each open page grew
 * from, so it can shrink back into the same icon when it closes.
 */
export function setPendingTransitionOrigin(origin: TransitionOrigin | null) {
  pending = origin ? { origin, at: Date.now() } : null;
}

/**
 * The origin of `routeKey`. A route takes the pending origin the first time
 * it is seen (the render that pushes it) and keeps it until it is dropped, so
 * its closing animation returns to the same place. Routes seen before an
 * origin was recorded keep `null` and use the slide transition.
 */
export function claimTransitionOrigin(routeKey: string) {
  if (routeOrigins.has(routeKey)) return routeOrigins.get(routeKey) ?? null;
  const fresh =
    pending && Date.now() - pending.at < PENDING_TTL_MS ? pending.origin : null;
  pending = null;
  routeOrigins.set(routeKey, fresh);
  if (routeOrigins.size > MAX_REMEMBERED_ROUTES) {
    const oldest = routeOrigins.keys().next().value;
    if (oldest !== undefined) routeOrigins.delete(oldest);
  }
  return fresh;
}

/**
 * Measures `view`, records it as the origin of the next pushed page, then
 * calls `navigate`. Without a measurable view the page simply slides in.
 */
export function navigateFromView(
  view: ViewInstance | null,
  navigate: () => void,
) {
  if (!view) {
    setPendingTransitionOrigin(null);
    navigate();
    return;
  }
  view.measureInWindow((x, y, width, height) => {
    const measured =
      width > 0 && height > 0 && Number.isFinite(x) && Number.isFinite(y);
    setPendingTransitionOrigin(measured ? { x, y, width, height } : null);
    navigate();
  });
}
