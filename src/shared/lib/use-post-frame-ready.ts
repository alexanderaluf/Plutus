import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import { runAfterTransitions } from "@/shared/motion/transition-tracker";

/**
 * Returns `false` during the first synchronous render so the page and its
 * critical above-the-fold UI commit in one small frame, then flips to `true`
 * to mount secondary sections: on the next animation frame, or, while a page
 * transition is running, once it has finished. Mounting during the slide
 * would block the UI thread under the animation and make it stutter on weak
 * phones.
 */
export function usePostFrameReady(enabled = true): boolean {
  const [ready, setReady] = useState(
    !enabled || typeof requestAnimationFrame !== "function",
  );

  useEffect(() => {
    if (!enabled || ready || typeof requestAnimationFrame !== "function") return;
    let cancelWait: (() => void) | null = null;
    // By the next frame the page's own transition has reported its start.
    const frameId = requestAnimationFrame(() => {
      cancelWait = runAfterTransitions(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(frameId);
      cancelWait?.();
    };
  }, [enabled, ready]);

  return ready;
}

/**
 * Latches `true` on the first render where `isOpen` is truthy so closed modal
 * sheets mount zero native/portal views during initial screen transitions.
 */
export function useLazySheetMount(isOpen: boolean): boolean {
  const [mounted, setMounted] = useState(isOpen);
  if (isOpen && !mounted) {
    setMounted(true);
  }
  return mounted;
}

/**
 * Coordinates first-mount layout with Gorhom BottomSheet on Android so a freshly
 * mounted lazy sheet waits one layout frame before opening instead of dropping
 * its initial snap command.
 */
export function useLazySheetOpenState(isOpen: boolean) {
  const [readyToOpen, setReadyToOpen] = useState(Platform.OS === "ios");
  const openedRef = useRef(Platform.OS === "ios");
  const openingFrame = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (openingFrame.current !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(openingFrame.current);
      }
    };
  }, []);

  const openAfterLayout = useCallback(() => {
    if (openedRef.current || openingFrame.current !== null) return;
    if (typeof requestAnimationFrame !== "function") {
      openedRef.current = true;
      setReadyToOpen(true);
      return;
    }
    openingFrame.current = requestAnimationFrame(() => {
      openingFrame.current = null;
      openedRef.current = true;
      setReadyToOpen(true);
    });
  }, []);

  const effectiveIsOpen = readyToOpen && isOpen;
  const canDismiss = useCallback(
    (open: boolean) => !open && openedRef.current && effectiveIsOpen,
    [effectiveIsOpen],
  );

  return { effectiveIsOpen, openAfterLayout, canDismiss };
}
