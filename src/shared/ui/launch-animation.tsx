import * as SplashScreen from "expo-splash-screen";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View, type ImageSourcePropType } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import {
  COIN,
  GLINTS,
  LAUNCH_ANIMATION_MS,
  LAUNCH_BACKGROUND,
  LAUNCH_SVG_SIZE,
  MOUNT_APP_AT,
  launchFrame,
  rimSegmentOpacity,
  sheenFrameOpacity,
  type LaunchFrame,
} from "./launch-animation-timeline";
import { getLaunchPhase, onAppMounted, setLaunchPhase } from "./launch-gate";

/* eslint-disable @typescript-eslint/no-require-imports */
// The same artwork the native splash shows (app.json → expo-splash-screen).
const ARTWORK = require("../../../assets/icons-android/splash-icon-light.png");
// Layers rendered by scripts/generate-launch-assets.cjs.
const HALO = require("../../../assets/launch/launch-halo.png");
const GOLD = require("../../../assets/launch/launch-gold.png");
const REED = require("../../../assets/launch/launch-reed.png");
const SHEEN: ImageSourcePropType[] = [
  require("../../../assets/launch/launch-sheen-0.png"),
  require("../../../assets/launch/launch-sheen-1.png"),
  require("../../../assets/launch/launch-sheen-2.png"),
  require("../../../assets/launch/launch-sheen-3.png"),
  require("../../../assets/launch/launch-sheen-4.png"),
  require("../../../assets/launch/launch-sheen-5.png"),
];
const RIM: ImageSourcePropType[] = [
  require("../../../assets/launch/launch-rim-00.png"),
  require("../../../assets/launch/launch-rim-01.png"),
  require("../../../assets/launch/launch-rim-02.png"),
  require("../../../assets/launch/launch-rim-03.png"),
  require("../../../assets/launch/launch-rim-04.png"),
  require("../../../assets/launch/launch-rim-05.png"),
  require("../../../assets/launch/launch-rim-06.png"),
  require("../../../assets/launch/launch-rim-07.png"),
  require("../../../assets/launch/launch-rim-08.png"),
  require("../../../assets/launch/launch-rim-09.png"),
  require("../../../assets/launch/launch-rim-10.png"),
  require("../../../assets/launch/launch-rim-11.png"),
];
/* eslint-enable @typescript-eslint/no-require-imports */

/** If the artwork has not reported onLoad by then, start anyway. */
const START_FALLBACK_MS = 250;
/** If the screens have not committed by then, fade out anyway. */
const FADE_FALLBACK_MS = 2000;
const REDUCED_MOTION_FADE_MS = 250;
/** Image-space (1024) → coin box (LAUNCH_SVG_SIZE). */
const UNIT = LAUNCH_SVG_SIZE / 1024;
const DISC_SIZE = 2 * COIN.discRadius * UNIT;

/**
 * The launch screen: the Plutus cameo is minted into a gold coin in one
 * second, then dissolves into the app.
 *
 * - The native splash stays up (`preventAutoHideAsync` in the root layout)
 *   until this screen's first frame, which is identical to it, has its
 *   artwork decoded; then the native splash hides and the animation starts
 *   at once.
 * - Only View opacity/transform animate (UI thread). Every layer is a
 *   pre-rendered PNG, so nothing is drawn per frame.
 * - The app's screens mount under the coin at MOUNT_APP_AT (LaunchAppGate)
 *   and the fade starts once they have committed, so mounting never steals
 *   frames from the animation.
 */
export function LaunchAnimation() {
  const reduceMotion = useReducedMotion();
  const [finished, setFinished] = useState(() => getLaunchPhase() === "done");
  const progress = useSharedValue(0);
  const fade = useSharedValue(1);
  const started = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const finish = () => {
    setLaunchPhase("done");
    setFinished(true);
  };

  const fadeOut = () => {
    const ms = reduceMotion
      ? REDUCED_MOTION_FADE_MS
      : (1 - MOUNT_APP_AT) * LAUNCH_ANIMATION_MS;
    if (reduceMotion) fade.set(withTiming(0, { duration: ms }));
    else progress.set(withTiming(1, { duration: ms, easing: Easing.linear }));
    timers.current.push(setTimeout(finish, ms + 50));
  };

  const start = () => {
    if (started.current || getLaunchPhase() === "done") return;
    started.current = true;
    try {
      SplashScreen.hide();
    } catch {
      // Already hidden (e.g. fast refresh): nothing to hand over.
    }
    const mintedAt = reduceMotion ? 0 : MOUNT_APP_AT * LAUNCH_ANIMATION_MS;
    if (!reduceMotion)
      progress.set(
        withTiming(MOUNT_APP_AT, { duration: mintedAt, easing: Easing.linear }),
      );
    timers.current.push(
      setTimeout(() => {
        // Coin minted: mount the screens underneath, fade once they are in.
        let faded = false;
        const once = () => {
          if (faded) return;
          faded = true;
          fadeOut();
        };
        const unsubscribe = onAppMounted(once);
        setLaunchPhase("mount-app");
        timers.current.push(
          setTimeout(() => {
            unsubscribe();
            once();
          }, FADE_FALLBACK_MS),
        );
      }, mintedAt),
    );
  };

  useEffect(() => {
    if (finished) return;
    const fallback = setTimeout(start, START_FALLBACK_MS);
    const pending = timers.current;
    return () => {
      clearTimeout(fallback);
      for (const timer of pending) clearTimeout(timer);
    };
    // `start` is idempotent and only reads refs and shared values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const screenStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion ? fade.get() : launchFrame(progress.get()).opacity,
  }));
  const coinStyle = useAnimatedStyle(() => {
    const frame = launchFrame(progress.get());
    return {
      transform: [
        { perspective: 900 },
        { rotateY: `${frame.rotateY}deg` },
        { scale: frame.scale },
      ],
    };
  });

  if (finished) return null;

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.screen, screenStyle]}
    >
      <Animated.View style={[styles.coin, coinStyle]}>
        <Layer progress={progress} source={HALO} kind="halo" />
        {/* Frame 0: exactly the native splash artwork. */}
        <Animated.Image
          source={ARTWORK}
          fadeDuration={0}
          onLoad={start}
          style={styles.layer}
        />
        <Layer progress={progress} source={GOLD} kind="gold" />
        {SHEEN.map((source, index) => (
          <Layer
            key={`sheen-${index}`}
            progress={progress}
            source={source}
            index={index}
            kind="sheen"
          />
        ))}
        <Gloss progress={progress} />
        <Layer progress={progress} source={REED} kind="reed" />
        {RIM.map((source, index) => (
          <Layer
            key={`rim-${index}`}
            progress={progress}
            source={source}
            index={index}
            kind="rim"
          />
        ))}
        {GLINTS.map((glint, index) => (
          <Glint
            key={`${glint.x}:${glint.y}`}
            x={glint.x * UNIT}
            y={glint.y * UNIT}
            index={index}
            progress={progress}
          />
        ))}
      </Animated.View>
    </Animated.View>
  );
}

type LayerKind = "halo" | "gold" | "reed" | "sheen" | "rim";

/** Opacity of a layer at a frame (runs on the UI thread). */
function layerOpacity(frame: LaunchFrame, kind: LayerKind, index: number) {
  "worklet";
  switch (kind) {
    case "halo":
      return frame.halo;
    case "gold":
      return frame.gold;
    case "reed":
      return frame.reed;
    case "sheen":
      return sheenFrameOpacity(frame.sheen, index);
    case "rim":
      return rimSegmentOpacity(frame.rim, index);
  }
}

/** One pre-rendered layer whose opacity follows the timeline. */
function Layer({
  progress,
  source,
  index = 0,
  kind,
}: {
  progress: SharedValue<number>;
  source: ImageSourcePropType;
  index?: number;
  kind: LayerKind;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: layerOpacity(launchFrame(progress.get()), kind, index),
  }));
  return (
    <Animated.Image
      source={source}
      fadeDuration={0}
      style={[styles.layer, style]}
    />
  );
}

/** A soft gloss gliding across the black enamel (clipped to the disc). */
function Gloss({ progress }: { progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const { sheen } = launchFrame(progress.get());
    return {
      opacity: sheen > 0 && sheen < 1 ? 0.16 : 0,
      transform: [
        { translateX: -DISC_SIZE + 2 * DISC_SIZE * sheen },
        { rotate: "24deg" },
      ],
    };
  });
  return (
    <View style={styles.disc}>
      <Animated.View style={[styles.glossBand, style]}>
        <LinearGradient
          colors={["#FFFFFF00", "#FFFFFFF2", "#FFFFFF00"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

/** A four-pointed star of light where the relief catches the light. */
function Glint({
  x,
  y,
  index,
  progress,
}: {
  x: number;
  y: number;
  index: number;
  progress: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const strength = launchFrame(progress.get()).glints[index];
    return { opacity: strength, transform: [{ scale: strength }] };
  });
  return (
    <Animated.View
      style={[styles.glint, { left: x - GLINT / 2, top: y - GLINT / 2 }, style]}
    >
      <View style={styles.glintHorizontal} />
      <View style={styles.glintVertical} />
      <View style={styles.glintCore} />
    </Animated.View>
  );
}

const GLINT = 30;

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: LAUNCH_BACKGROUND,
    zIndex: 1000,
    elevation: 1000,
  },
  coin: {
    width: LAUNCH_SVG_SIZE,
    height: LAUNCH_SVG_SIZE,
  },
  layer: {
    ...StyleSheet.absoluteFill,
    width: LAUNCH_SVG_SIZE,
    height: LAUNCH_SVG_SIZE,
  },
  disc: {
    position: "absolute",
    left: (LAUNCH_SVG_SIZE - DISC_SIZE) / 2,
    top: (LAUNCH_SVG_SIZE - DISC_SIZE) / 2,
    width: DISC_SIZE,
    height: DISC_SIZE,
    borderRadius: DISC_SIZE / 2,
    overflow: "hidden",
  },
  glossBand: {
    position: "absolute",
    left: DISC_SIZE / 2 - 30,
    top: -DISC_SIZE / 2,
    width: 60,
    height: DISC_SIZE * 2,
  },
  glint: {
    position: "absolute",
    width: GLINT,
    height: GLINT,
    alignItems: "center",
    justifyContent: "center",
  },
  glintHorizontal: {
    position: "absolute",
    width: GLINT,
    height: 2,
    borderRadius: 1,
    backgroundColor: "#FFF8DC",
  },
  glintVertical: {
    position: "absolute",
    width: 2,
    height: GLINT,
    borderRadius: 1,
    backgroundColor: "#FFF8DC",
  },
  glintCore: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "#FFFFFF",
  },
});
