/**
 * Skeleton screens for the app: soft grey shapes in the layout a screen is about to show, breathing gently while
 * the data loads, in place of a spinner. Screen readers hear "Loading" once. With "reduce motion" on, the shapes
 * stay still.
 *  - <Bone />: one shape.
 *  - <SkeletonRows rows={3} />: list rows (a circle, two lines, a small button), for a card that is filling in.
 *  - <SkeletonScreen />: a whole screen (a title, numbers, cards), for a screen that is loading.
 */
import { createContext, useContext, useEffect } from 'react';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';

import { palette, radii } from '@/constants/theme';

const Pulse = createContext<SharedValue<number> | null>(null);

/** Shares one breathing animation with every shape inside it, so they move together. */
function Breathe({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    p.set(withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [p, reduce]);
  return (
    <Pulse.Provider value={p}>
      <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading" accessibilityState={{ busy: true }} style={style}>
        {children}
      </View>
    </Pulse.Provider>
  );
}

export function Bone({ w = '100%', h = 12, r = 6, style }: { w?: DimensionValue; h?: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const p = useContext(Pulse);
  const anim = useAnimatedStyle(() => ({ opacity: p ? 0.55 + 0.45 * p.get() : 1 }));
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: palette.line }, anim, style]} />;
}

function Row({ first }: { first?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: palette.paper }}>
      <Bone w={38} h={38} r={19} />
      <View style={{ flex: 1, gap: 8 }}>
        <Bone w="62%" h={13} />
        <Bone w="38%" h={10} />
      </View>
      <Bone w={54} h={26} r={9} />
    </View>
  );
}

/** List rows, for a card or list that is filling in. */
export function SkeletonRows({ rows = 3, style }: { rows?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Breathe style={style}>
      {Array.from({ length: rows }, (_, i) => <Row key={i} first={i === 0} />)}
    </Breathe>
  );
}

const card: ViewStyle = { backgroundColor: palette.surface, borderRadius: radii.card, padding: 16, borderWidth: 1, borderColor: palette.line };

/** A whole screen that is loading: a title, a row of numbers and a few cards. */
export function SkeletonScreen({ style, cards = 2 }: { style?: StyleProp<ViewStyle>; cards?: number }) {
  return (
    <Breathe style={[{ gap: 14, marginTop: 16 }, style]}>
      <View style={{ gap: 8 }}>
        <Bone w="55%" h={22} r={8} />
        <Bone w="80%" h={11} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[card, { flex: 1, gap: 8, padding: 12 }]}>
            <Bone w="55%" h={20} r={6} />
            <Bone w="80%" h={9} />
          </View>
        ))}
      </View>
      {Array.from({ length: cards }, (_, i) => (
        <View key={i} style={card}>
          <Bone w="42%" h={15} style={{ marginBottom: 6 }} />
          {[0, 1, 2].map((j) => <Row key={j} first={j === 0} />)}
        </View>
      ))}
    </Breathe>
  );
}
