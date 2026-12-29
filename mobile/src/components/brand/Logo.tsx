import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

/**
 * The Eschool logo, the same as the old Eschool site and the website: Font Awesome's graduation cap in blue,
 * "E" in blue and "school" in light blue, in Poppins Bold. Every screen uses these, so the logo looks the same
 * everywhere. On a blue or dark background it sits on a small white card, so the colours stay the same.
 */
export const LOGO_BLUE = '#4361ee';
export const LOGO_LIGHT = '#4cc9f0';
const CAP = 'M320 416Q308 416 296 412L16 311Q1 304 0 288Q1 272 16 265L74 244Q49 205 48 156V128Q45 84 26 47Q16 28 3 10Q-2 3 1 -5Q4 -13 12 -16L76 -32Q83 -33 89 -30Q94 -26 96 -19Q106 47 94 89Q89 111 80 131V156Q81 202 108 238Q127 261 157 273L314 335Q328 339 335 326Q339 312 326 305L169 244Q150 236 137 222L296 164Q308 160 320 160Q332 160 344 164L624 265Q639 272 640 288Q639 304 624 311L344 412Q332 416 320 416ZM128 40Q130 12 184 -9Q238 -31 320 -32Q402 -31 456 -9Q510 12 512 40L497 185L355 134Q338 128 320 128Q302 128 286 134L143 185L128 40Z';

/** The graduation cap (Font Awesome 6, fa-graduation-cap). `size` is its height. */
export function CapMark({ size = 28, color = LOGO_BLUE }: { size?: number; color?: string }) {
  return (
    <Svg width={size * 1.25} height={size} viewBox="0 0 640 512">
      <G transform="translate(0 448) scale(1 -1)">
        <Path d={CAP} fill={color} />
      </G>
    </Svg>
  );
}

/** The name's text style at a given mark size (used by Wordmark and the opening animation). */
export function nameStyle(size: number) {
  return [styles.name, { fontSize: size * 0.9, lineHeight: size * 1.2 }];
}
export const wordmarkGap = (size: number) => size * 0.3;

/** The name: "E" in blue, "school" in light blue. */
export function LogoName({ size }: { size: number }) {
  return (
    <Text style={nameStyle(size)}>
      E<Text style={{ color: LOGO_LIGHT }}>school</Text>
    </Text>
  );
}

/** Cap + name, in one row. `size` is the cap's height; the name scales with it. `onDark` puts it on a white card. */
export function Wordmark({
  size = 26,
  onDark = false,
  style,
}: {
  size?: number;
  /** kept for older callers: the logo's colours never change */
  color?: string;
  onDark?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[styles.row, { gap: wordmarkGap(size) }, onDark && styles.card, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Eschool"
    >
      <CapMark size={size} />
      <LogoName size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  name: { fontFamily: 'Poppins_700Bold', color: LOGO_BLUE, includeFontPadding: false },
  card: { backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7, alignSelf: 'flex-start' },
});
