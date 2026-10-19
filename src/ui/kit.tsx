import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageResizeMode,
  type ImageStyle,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

// Demo-only visual language, laid out after docs/02-design/design-system.md
// ("Editorial Playground"): a plain white page, photos before decoration, no
// shadows except a thin one under floating UI, corner radii within 10-16.
// The accent is one of the listed candidates (ultramarine). Every value here
// is provisional and does not confirm a brand palette or a font.
export const ui = {
  color: {
    accent: '#1F3AE0',
    accentStrong: '#1F3AE0',
    accentSoft: '#E9EDFF',
    canvas: '#FFFFFF',
    hairline: '#E4E4E1',
    ink: '#111111',
    inkMuted: '#5E5E5A',
    inkSoft: '#8C8C87',
    onInk: '#FFFFFF',
    overlay: 'rgba(17, 17, 17, 0.55)',
    skeleton: '#EFEFEC',
    success: '#177F4F',
    surface: '#FFFFFF',
    surfaceSunken: '#F4F4F1',
  },
  // One family everywhere: the platform's own sans (San Francisco and
  // Hiragino Sans on iOS, Roboto and Noto Sans on Android), which is what the
  // large social apps use. `display` is kept as a name so headings can be
  // given a different family later in one place.
  font: {
    display: undefined as string | undefined,
  },
  // Type scale modelled on the large social apps (Product Owner request):
  // 15 / 21 body as in Threads, 13 / 18 secondary and 20 / 26 heavy section
  // titles close to X, 14 / 19 dense rows as in Instagram. Line height is
  // about 1.3-1.4 of the size for text and about 1.15 for large headings.
  // Provisional, like every value here.
  type: {
    hero: { fontSize: 48, fontWeight: '800', letterSpacing: -1.2, lineHeight: 54 },
    heroMedium: { fontSize: 40, fontWeight: '800', letterSpacing: -1, lineHeight: 46 },
    heroSmall: { fontSize: 32, fontWeight: '800', letterSpacing: -0.6, lineHeight: 38 },
    largeTitle: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5, lineHeight: 34 },
    title: { fontSize: 20, fontWeight: '800', letterSpacing: -0.2, lineHeight: 26 },
    headline: { fontSize: 17, fontWeight: '700', lineHeight: 22 },
    // 1.5 or more for Japanese running text (Digital Agency design system).
    body: { fontSize: 15, fontWeight: '400', lineHeight: 23 },
    bodyStrong: { fontSize: 15, fontWeight: '700', lineHeight: 23 },
    callout: { fontSize: 14, fontWeight: '400', lineHeight: 19 },
    caption: { fontSize: 13, fontWeight: '400', lineHeight: 18 },
    captionStrong: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
    micro: { fontSize: 12, fontWeight: '600', lineHeight: 16 },
    button: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
  },
  radius: { button: 14, card: 16, chip: 8, photo: 12, sheet: 16, tile: 10 },
  shadow: {
    // Shadows are not used on ordinary surfaces (design-system: Shadow).
    card: {} as ViewStyle,
    floating: Platform.select<ViewStyle>({
      default: {
        elevation: 4,
        shadowColor: '#000000',
        shadowOffset: { height: 4, width: 0 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
      web: { boxShadow: '0 4px 16px rgba(17, 17, 17, 0.10)' } as ViewStyle,
    }) as ViewStyle,
  },
} as const;

// Animated's native driver does not exist on web.
const nativeDriver = Platform.OS !== 'web';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) setReduced(value);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Pressable that springs slightly smaller while held.
export function PressableScale({
  children,
  pressedScale = 0.96,
  style,
  ...rest
}: Omit<PressableProps, 'children' | 'style'> & {
  children: ReactNode;
  pressedScale?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const animateTo = (toValue: number) => {
    Animated.spring(scale, {
      bounciness: 6,
      speed: 40,
      toValue,
      useNativeDriver: nativeDriver,
    }).start();
  };
  // One element carries both the layout style and the scale, so percentage
  // widths and flex set by the caller apply to the pressable itself.
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(event) => {
        if (!rest.disabled) animateTo(pressedScale);
        rest.onPressIn?.(event);
      }}
      onPressOut={(event) => {
        animateTo(1);
        rest.onPressOut?.(event);
      }}
      style={[style, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

// Fades and lifts its children in once on mount. delay staggers lists.
export function FadeInView({
  children,
  delay = 0,
  distance = 12,
  style,
  testID,
}: {
  children: ReactNode;
  delay?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(progress, {
      delay,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: nativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [delay, progress]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [distance, 0],
              }),
            },
          ],
        },
      ]}
      testID={testID}
    >
      {children}
    </Animated.View>
  );
}

// Scales in with a small overshoot, for badges and completion marks.
export function PopInView({
  children,
  delay = 0,
  style,
}: {
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.spring(progress, {
      bounciness: 12,
      delay,
      speed: 14,
      toValue: 1,
      useNativeDriver: nativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [delay, progress]);
  return (
    <Animated.View style={[style, { opacity: progress, transform: [{ scale: progress }] }]}>
      {children}
    </Animated.View>
  );
}

type FadeImageProps = {
  // Previews that are meaningful on their own pass a label; tiles and covers
  // stay decorative because their container is labelled by the caller.
  accessibilityLabel?: string;
  resizeMode?: ImageResizeMode;
  style?: StyleProp<ImageStyle>;
  uri: string;
};

function FadeImageInner({
  accessibilityLabel,
  resizeMode = 'cover',
  style,
  uri,
}: FadeImageProps) {
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(0));
  const reveal = () => {
    if (reduced) {
      opacity.setValue(1);
      return;
    }
    Animated.timing(opacity, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: nativeDriver,
    }).start();
  };
  return (
    <Animated.Image
      accessibilityLabel={accessibilityLabel}
      accessible={accessibilityLabel ? true : false}
      onError={() => opacity.setValue(1)}
      onLoad={reveal}
      resizeMode={resizeMode}
      source={{ uri }}
      style={[style, { opacity: reduced ? 1 : opacity }]}
    />
  );
}

// Photo that fades in once it has loaded. Keyed on the uri so a new photo
// starts again from transparent.
export function FadeImage(props: FadeImageProps) {
  return <FadeImageInner key={props.uri} {...props} />;
}

// Softly pulsing placeholder block shown while content loads.
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const [pulse] = useState(() => new Animated.Value(0.55));
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          toValue: 1,
          useNativeDriver: nativeDriver,
        }),
        Animated.timing(pulse, {
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          toValue: 0.55,
          useNativeDriver: nativeDriver,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);
  return (
    <Animated.View
      accessible={false}
      style={[styles.skeleton, style, { opacity: pulse }]}
    />
  );
}

// Each hue made just dark enough for the white initial to reach 4.5:1 (WCAG AA);
// chosen by the Product Owner over dark initials on the lighter colors.
const avatarColors = ['#DF3600', '#328078', '#6170C5', '#E61059', '#A96500', '#0778D3', '#39863C', '#B04BC1'];

export function avatarColorFor(seed: string): string {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return avatarColors[hash % avatarColors.length];
}

export function avatarInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? Array.from(trimmed)[0].toUpperCase() : '?';
}

// Colored circle with the first character of a name. Decorative by default:
// the name itself is expected to be shown or announced next to it.
export function Avatar({
  name,
  seed,
  size = 36,
  style,
  uri,
}: {
  name: string;
  seed?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
  // A photo to show instead of the initial. The initial stays underneath while it loads.
  uri?: string;
}) {
  return (
    <View
      accessible={false}
      style={[
        styles.avatar,
        {
          backgroundColor: avatarColorFor(seed ?? name),
          borderRadius: size / 2,
          height: size,
          width: size,
        },
        uri ? styles.avatarClip : null,
        style,
      ]}
    >
      <Text style={[styles.avatarLabel, { fontSize: size * 0.44, lineHeight: size * 0.6 }]}>
        {avatarInitial(name)}
      </Text>
      {uri ? <FadeImage resizeMode="cover" style={StyleSheet.absoluteFill} uri={uri} /> : null}
    </View>
  );
}

// Overlapping avatars for a member list, with a "+N" overflow chip.
export function AvatarStack({
  max = 5,
  members,
  size = 32,
}: {
  max?: number;
  members: readonly { id: string; name: string; uri?: string }[];
  size?: number;
}) {
  const shown = members.slice(0, max);
  const rest = members.length - shown.length;
  return (
    <View accessible={false} style={styles.avatarStack}>
      {shown.map((member, index) => (
        <Avatar
          key={member.id}
          name={member.name}
          seed={member.id}
          size={size}
          style={[styles.avatarRing, index > 0 ? { marginLeft: -size * 0.28 } : null]}
          uri={member.uri}
        />
      ))}
      {rest > 0 ? (
        <View
          style={[
            styles.avatar,
            styles.avatarRing,
            styles.avatarOverflow,
            { borderRadius: size / 2, height: size, marginLeft: -size * 0.28, width: size },
          ]}
        >
          <Text style={[styles.avatarOverflowLabel, { fontSize: size * 0.36 }]}>+{rest}</Text>
        </View>
      ) : null}
    </View>
  );
}

// Small rounded label, e.g. a status or a count.
export function Chip({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'accent' | 'ink' | 'neutral' | 'success';
}) {
  return (
    <View
      style={[
        styles.chip,
        tone === 'accent' ? styles.chipAccent : null,
        tone === 'ink' ? styles.chipInk : null,
        tone === 'success' ? styles.chipSuccess : null,
      ]}
    >
      <Text
        style={[
          styles.chipLabel,
          tone === 'accent' ? styles.chipLabelAccent : null,
          tone === 'ink' || tone === 'success' ? styles.chipLabelOnDark : null,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

// Story-style segmented position bar for a paged reader.
export function ProgressSegments({
  count,
  current,
  light = false,
}: {
  count: number;
  current: number;
  light?: boolean;
}) {
  return (
    <View accessible={false} style={styles.segments}>
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          style={[
            styles.segment,
            light ? styles.segmentLight : null,
            index <= current ? (light ? styles.segmentLightOn : styles.segmentOn) : null,
          ]}
        />
      ))}
    </View>
  );
}

// Thin animated bar, e.g. "3 of 5 members posted".
export function ProgressBar({ ratio }: { ratio: number }) {
  const clamped = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0;
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(value, {
      duration: 500,
      easing: Easing.out(Easing.cubic),
      toValue: clamped,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [clamped, value]);
  return (
    <View accessible={false} style={styles.progressTrack}>
      <Animated.View
        style={[
          styles.progressFill,
          { width: value.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
        ]}
      />
    </View>
  );
}

type ConfettiPiece = {
  color: string;
  delay: number;
  drift: number;
  left: number;
  rotate: number;
  size: number;
};

const confettiColors = ['#FF5A3C', '#FFC53D', '#3DB8FF', '#7C5CFF', '#1F9D62', '#FF7AB6'];

function createConfettiPieces(count: number): ConfettiPiece[] {
  return Array.from({ length: count }, (_, index) => ({
    color: confettiColors[index % confettiColors.length],
    delay: Math.random() * 350,
    drift: (Math.random() - 0.5) * 120,
    left: Math.random() * 100,
    rotate: 180 + Math.random() * 540,
    size: 6 + Math.random() * 6,
  }));
}

// One short burst of falling paper, for the moment a ZINE is completed.
// Renders nothing when the user prefers reduced motion.
export function Confetti({ count = 28 }: { count?: number }) {
  const reduced = useReducedMotion();
  const [pieces] = useState(() => createConfettiPieces(count));
  const [progress] = useState(() => new Animated.Value(0));
  const [done, setDone] = useState(false);
  useEffect(() => {
    const animation = Animated.timing(progress, {
      duration: 2200,
      easing: Easing.out(Easing.quad),
      toValue: 1,
      useNativeDriver: nativeDriver,
    });
    animation.start(({ finished }) => {
      if (finished) setDone(true);
    });
    return () => animation.stop();
  }, [progress]);
  if (reduced || done) return null;
  return (
    <View accessible={false} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, index) => {
        const start = piece.delay / 2200;
        return (
          <Animated.View
            key={index}
            style={[
              styles.confetti,
              {
                backgroundColor: piece.color,
                height: piece.size * 1.6,
                left: `${piece.left}%`,
                opacity: progress.interpolate({
                  extrapolate: 'clamp',
                  inputRange: [start, start + 0.05, 0.85, 1],
                  outputRange: [0, 1, 1, 0],
                }),
                transform: [
                  {
                    translateY: progress.interpolate({
                      extrapolate: 'clamp',
                      inputRange: [start, 1],
                      outputRange: [-20, 620],
                    }),
                  },
                  {
                    translateX: progress.interpolate({
                      extrapolate: 'clamp',
                      inputRange: [start, 1],
                      outputRange: [0, piece.drift],
                    }),
                  },
                  {
                    rotate: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', `${piece.rotate}deg`],
                    }),
                  },
                ],
                width: piece.size,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

// Short message that slides up from the bottom and removes itself.
export function Toast({
  message,
  onDone,
  testID,
}: {
  message: string;
  onDone: () => void;
  testID?: string;
}) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.sequence([
      Animated.timing(progress, {
        duration: 220,
        easing: Easing.out(Easing.cubic),
        toValue: 1,
        useNativeDriver: nativeDriver,
      }),
      Animated.delay(2200),
      Animated.timing(progress, {
        duration: 220,
        toValue: 0,
        useNativeDriver: nativeDriver,
      }),
    ]);
    animation.start(({ finished }) => {
      if (finished) onDone();
    });
    return () => animation.stop();
    // The toast runs once per message; onDone identity must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message, progress]);
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      accessibilityRole="text"
      pointerEvents="none"
      style={[
        styles.toast,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }),
            },
          ],
        },
      ]}
      testID={testID}
    >
      <Text style={styles.toastLabel}>{message}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarClip: { overflow: 'hidden' },
  avatarLabel: { color: ui.color.onInk, fontWeight: '700' },
  avatarOverflow: { backgroundColor: ui.color.surfaceSunken },
  avatarOverflowLabel: { color: ui.color.inkMuted, fontWeight: '700' },
  avatarRing: { borderColor: ui.color.surface, borderWidth: 2 },
  avatarStack: { alignItems: 'center', flexDirection: 'row' },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: ui.color.surfaceSunken,
    borderRadius: ui.radius.chip,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipAccent: { backgroundColor: ui.color.accentSoft },
  chipInk: { backgroundColor: ui.color.ink },
  chipLabel: { color: ui.color.inkMuted, ...ui.type.captionStrong },
  chipLabelAccent: { color: ui.color.accentStrong },
  chipLabelOnDark: { color: ui.color.onInk },
  chipSuccess: { backgroundColor: ui.color.success },
  confetti: { borderRadius: 2, position: 'absolute', top: 0 },
  progressFill: { backgroundColor: ui.color.accent, borderRadius: 3, height: 6 },
  progressTrack: {
    backgroundColor: ui.color.hairline,
    borderRadius: 3,
    height: 6,
    overflow: 'hidden',
    width: '100%',
  },
  segment: { backgroundColor: ui.color.hairline, borderRadius: 2, flex: 1, height: 3 },
  segmentLight: { backgroundColor: 'rgba(255, 255, 255, 0.35)' },
  segmentLightOn: { backgroundColor: '#FFFFFF' },
  segmentOn: { backgroundColor: ui.color.ink },
  segments: { flexDirection: 'row', gap: 4, width: '100%' },
  skeleton: { backgroundColor: ui.color.skeleton, borderRadius: ui.radius.tile },
  toast: {
    alignSelf: 'center',
    backgroundColor: ui.color.ink,
    borderRadius: ui.radius.chip,
    bottom: 88,
    paddingHorizontal: 18,
    paddingVertical: 10,
    position: 'absolute',
    ...ui.shadow.floating,
  },
  toastLabel: { color: ui.color.onInk, ...ui.type.callout, fontWeight: '600' },
});
