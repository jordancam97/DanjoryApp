import * as SplashScreen from 'expo-splash-screen';
import * as React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

// The logo images have a white background, so the splash is always white
// (also in dark mode) to blend with them.
const BACKGROUND = '#ffffff';

// Logo crop is 1220x700 px, split into three horizontal slices.
const LOGO_WIDTH = 280;
const SCALE = LOGO_WIDTH / 1220;
const LEAVES_HEIGHT = 350 * SCALE;
const NAME_HEIGHT = 205 * SCALE;
const STUDIO_HEIGHT = 145 * SCALE;

const LEAVES = require('@/assets/images/logo-leaves.png');
const NAME = require('@/assets/images/logo-name.png');
const STUDIO = require('@/assets/images/logo-studio.png');

// Colors taken from the logo: green leaves and gold leaf.
const DOT_COLORS = ['#4f7a1f', '#c9a24a', '#2f3a24'];

const SMOOTH = Easing.inOut(Easing.sin);

// Fade out the native splash so it hands over smoothly to this component.
SplashScreen.setOptions({ fade: true, duration: 300 });

type AnimatedSplashProps = {
  /** When true (and the intro has finished), the splash plays its exit animation. */
  isReady: boolean;
  /** Called once the exit animation is complete; unmount the splash here. */
  onFinish: () => void;
};

export function AnimatedSplash({ isReady, onFinish }: AnimatedSplashProps) {
  const reduceMotion = useReducedMotion();
  const [introDone, setIntroDone] = React.useState(false);

  // 0 → 1 intro progress for each layer.
  const leavesIn = useSharedValue(0);
  const nameIn = useSharedValue(0);
  const studioIn = useSharedValue(0);
  // Looping "breathing" of the leaves while loading.
  const breathe = useSharedValue(0);
  // 0 → 1 exit progress.
  const exit = useSharedValue(0);
  const dot0 = useSharedValue(0);
  const dot1 = useSharedValue(0);
  const dot2 = useSharedValue(0);
  const dotsVisible = useSharedValue(0);

  const startedRef = React.useRef(false);

  function handleLayout() {
    if (startedRef.current) return;
    startedRef.current = true;

    // Our view is on screen: hide the native splash underneath.
    SplashScreen.hide();

    if (reduceMotion) {
      leavesIn.value = 1;
      nameIn.value = 1;
      studioIn.value = 1;
      dotsVisible.value = withTiming(1, { duration: 200 });
      setIntroDone(true);
      return;
    }

    // Intro: leaves bloom in, then the name rises, then "STUDIO" fades in.
    leavesIn.value = withDelay(150, withSpring(1, { damping: 14, stiffness: 90 }));
    nameIn.value = withDelay(500, withTiming(1, { duration: 550, easing: Easing.out(Easing.cubic) }));
    studioIn.value = withDelay(
      800,
      withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished) scheduleOnRN(setIntroDone, true);
      })
    );

    // Loading loop: leaves gently float, dots bounce one after another.
    breathe.value = withDelay(
      1000,
      withRepeat(withSequence(withTiming(1, { duration: 1300, easing: SMOOTH }), withTiming(0, { duration: 1300, easing: SMOOTH })), -1)
    );
    dotsVisible.value = withDelay(1100, withTiming(1, { duration: 300 }));
    [dot0, dot1, dot2].forEach((dot, i) => {
      dot.value = withDelay(
        1100 + i * 150,
        withRepeat(withSequence(withTiming(1, { duration: 350, easing: SMOOTH }), withTiming(0, { duration: 350, easing: SMOOTH })), -1)
      );
    });
  }

  // Exit once the app is ready and the intro has played.
  React.useEffect(() => {
    if (!isReady || !introDone) return;

    [breathe, dot0, dot1, dot2].forEach((v) => cancelAnimation(v));
    exit.value = withTiming(
      1,
      { duration: reduceMotion ? 250 : 650, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) scheduleOnRN(onFinish);
      }
    );
  }, [isReady, introDone]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(exit.value, [0.4, 1], [1, 0], 'clamp'),
  }));

  const leavesStyle = useAnimatedStyle(() => ({
    opacity: leavesIn.value,
    transform: [
      { translateY: interpolate(leavesIn.value, [0, 1], [24, 0]) - breathe.value * 5 - exit.value * 24 },
      { scale: interpolate(leavesIn.value, [0, 1], [0.6, 1]) + breathe.value * 0.03 + exit.value * 0.15 },
      { rotate: `${interpolate(leavesIn.value, [0, 1], [-8, 0])}deg` },
    ],
  }));

  const nameStyle = useAnimatedStyle(() => ({
    opacity: nameIn.value * (1 - exit.value),
    transform: [{ translateY: interpolate(nameIn.value, [0, 1], [16, 0]) + exit.value * 12 }],
  }));

  const studioStyle = useAnimatedStyle(() => ({
    opacity: studioIn.value * (1 - exit.value),
    transform: [
      { translateY: interpolate(studioIn.value, [0, 1], [10, 0]) + exit.value * 12 },
      { scaleX: interpolate(studioIn.value, [0, 1], [0.85, 1]) },
    ],
  }));

  const dotsStyle = useAnimatedStyle(() => ({
    opacity: dotsVisible.value * (1 - Math.min(exit.value * 3, 1)),
  }));

  return (
    <Animated.View
      onLayout={handleLayout}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.container, containerStyle]}>
      <View style={styles.logo}>
        <Animated.Image source={LEAVES} style={[styles.leaves, leavesStyle]} />
        <Animated.Image source={NAME} style={[styles.name, nameStyle]} />
        <Animated.Image source={STUDIO} style={[styles.studio, studioStyle]} />
      </View>
      <Animated.View style={[styles.dots, dotsStyle]}>
        <Dot progress={dot0} color={DOT_COLORS[0]} />
        <Dot progress={dot1} color={DOT_COLORS[1]} />
        <Dot progress={dot2} color={DOT_COLORS[2]} />
      </Animated.View>
    </Animated.View>
  );
}

function Dot({ progress, color }: { progress: SharedValue<number>; color: string }) {
  const style = useAnimatedStyle(() => ({
    opacity: 0.35 + progress.value * 0.65,
    transform: [{ translateY: -progress.value * 6 }, { scale: 1 + progress.value * 0.2 }],
  }));

  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  container: {
    zIndex: 1000,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BACKGROUND,
  },
  logo: {
    width: LOGO_WIDTH,
    alignItems: 'center',
  },
  leaves: { width: LOGO_WIDTH, height: LEAVES_HEIGHT },
  name: { width: LOGO_WIDTH, height: NAME_HEIGHT },
  studio: { width: LOGO_WIDTH, height: STUDIO_HEIGHT },
  dots: {
    position: 'absolute',
    bottom: '22%',
    flexDirection: 'row',
    gap: 10,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
