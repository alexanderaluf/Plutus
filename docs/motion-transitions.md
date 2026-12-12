# Navigation motion

Plutus moves like the reference design (Claude Duet on Android): one
ease-in-out curve, slow at both ends and quick in the middle, on every
navigation transition, on Android and iOS alike. Read this before you add a
screen, a way to open one, a tab, or an animation tied to navigation.

## Where things live

| Need | Use |
| --- | --- |
| Curve, durations, distances | `src/shared/motion/motion-tokens.ts` |
| Reanimated animation on the curve | `withMotion(value, duration)` (`src/shared/motion/with-motion.ts`) |
| Stack springs | `settleSpring(duration)` (`src/shared/navigation/stack-transitions.ts`) |
| Dim and back ring | `src/shared/navigation/stack-card-overlay.tsx` |
| Wait for a transition | `runAfterTransitions` (`src/shared/motion/transition-tracker.ts`), used by `usePostFrameReady` |
| Page transitions | `src/shared/navigation/stack-transitions.ts` (root JS stack, `expo-router/js-stack`) |
| Open a page from an icon | `navigateFromView(view, () => router.push(…))` (`src/shared/motion/transition-origin.ts`) |
| Tab switches | `src/shared/navigation/tab-pager.tsx` and `tab-shell.tsx` |
| Navbar pill | `SlidingIndicator` with `stretch` (`src/shared/ui/sliding-indicator.tsx`) |
| Chat sidebar | `src/features/local-ai/components/chat-sidebar.tsx` |
| Reduce Motion | `ReduceMotion.System` (Reanimated), `isReduceMotionEnabled()` (stack) |

## The transitions

- **Push** (rows, settings items, notifications, widgets): the page slides in
  from the edge over the current page, which dims.
- **Back** (back button, back key, system gesture, edge swipe): the page
  lifts off first: it shrinks to sit between the top and bottom safe areas,
  rounds its corners, gains a hairline ring (drawn by the overlay under it)
  and drifts slightly; then it slides away over the brightening previous
  page. During an edge swipe the finger drives the same path.
- **Grow from an icon** (header AI and profile keys, the navbar action
  button): the page starts as a small rounded card over the icon and grows to
  full screen; back shrinks it into the same icon, quicker, and it fades into
  the icon at the very end, so nothing hangs over the icon. Spring tails are
  trimmed (`ARRIVED`): pages land crisply instead of crawling the last percent. Use `navigateFromView` for
  any key or button that opens a page; rows and list items keep the slide.
- **Tabs**: the two pages slide past each other like a pager, in the
  direction of the pressed tab (mirrored in RTL); the pill moves with them and
  stretches on its way. Tab switches do not replay the page entrance.
- **Chat sidebar**: the whole chat is a card that slides aside over the
  sidebar, which fades in item by item. A swipe from the start edge opens it
  (the AI route has no stack edge swipe for this reason); back closes it first.

## Weak phones

Every animation must survive a stalled UI thread (a page mounting, a slow
phone) without skipping. Wall-clock animations (`withTiming`, React Native's
native `timing`) jump to their end after a stall; the page then "just
appears". So:

- Reanimated motion uses `withMotion`: the app's curve on a clock that
  advances at most `MAX_FRAME_STEP_MS` per frame. Gesture releases use
  critically damped `withSpring` (also capped, at 64 ms).
- Stack transitions use `settleSpring`: critically damped native springs,
  which Android and iOS advance at most 64 ms per frame.
- Animate transforms and opacity only. No `left`/`width` (layout per frame),
  no fading of a whole page (offscreen blending per frame), and no corner
  radius re-clipped every frame on big views where a switch will do.
- Do no heavy work during a transition: pushed pages skip their content
  entrance (`screenLayout` in `_layout.tsx`), deferred sections wait with
  `runAfterTransitions`, and tab slides start after the new tab committed.

## Rules

1. Use the tokens, `withMotion` and `settleSpring`. No `withTiming`,
   `Easing.bezier`, `Easing.in/out` or spring constants of your own in
   navigation code; `tests/motion-transitions.test.cjs` checks it.
2. Keep the root stack the JS stack with `rootScreenOptions`. The native stack
   cannot grow pages from an icon or shrink them on back.
3. Respect Reduce Motion: `withMotion` follows the system setting (Reanimated
   jumps to the end), springs pass `ReduceMotion.System`, and the stack
   switches to a cross-fade.
4. The tab shell's `Screen` stays the direct child of the `ScreenContainer`
   and is never frozen. The leaving tab stays visible, attached and unfrozen
   until the slide ends (`tests/tab-shell-visibility.test.cjs`).
5. Animated wrappers are `Animated.View`s. Any plain `View` whose props
   change with state (open, leaving, …) needs `collapsable={false}`
   (`docs/android-mount-crash-safety.md`).
6. Navigation plays no haptic. Haptics follow a resolved write only.
