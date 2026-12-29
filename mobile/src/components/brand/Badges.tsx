import { View } from 'react-native';
import { SvgUri } from 'react-native-svg';

import { Icon, fromFa } from '@/components/Icon';
import { API_URL } from '@/lib/config';

/**
 * Badges drawn the way the old Eschool site drew them, the same as the website (web/kit-src/brand.ts):
 * medals in their tier's colour for badges, a coloured circle for other achievements, and the crest picture for
 * Legendary badges. All grey with a lock until earned.
 */
const TIER: Record<string, string> = { bronze: '#b45309', silver: '#64748b', gold: '#d97706', platinum: '#0891b2', diamond: '#7c3aed' };
const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];
const tierColor = (tier?: string | number | null, fallback = '#d97706') =>
  (typeof tier === 'number' ? TIER[TIERS[tier - 1]] : TIER[String(tier || '').toLowerCase()]) ?? fallback;

function Lock({ size }: { size: number }) {
  const s = Math.max(18, size * 0.36);
  return (
    <View style={{ position: 'absolute', right: -2, bottom: -2, width: s, height: s, borderRadius: s / 2, backgroundColor: '#fff', borderWidth: 1, borderColor: '#DDE1EA', alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="lock" size={s * 0.5} color="#5A6278" />
    </View>
  );
}

/** A badge's medal: a disc in its tier's colour with the icon in white. */
export function TierMedal({ icon, tier, color, unlocked, size = 52 }: { icon: string; tier?: string | number | null; color?: string; unlocked: boolean; size?: number }) {
  const c = color ?? tierColor(tier);
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, padding: size * 0.07, backgroundColor: unlocked ? `${c}AA` : '#E3E6ED', opacity: unlocked ? 1 : 0.55 }}>
        <View style={{ flex: 1, borderRadius: size, backgroundColor: unlocked ? c : '#B7BDCB', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={fromFa(icon)} size={size * 0.38} color="#fff" />
        </View>
      </View>
      {unlocked ? null : <Lock size={size} />}
    </View>
  );
}

/** Another achievement: a circle in its colour with the icon in white. */
export function AchCircle({ icon, color, unlocked, size = 52 }: { icon: string; color: string; unlocked: boolean; size?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: unlocked ? color : '#E8EBF2', borderWidth: 3, borderColor: unlocked ? `${color}66` : '#DDE1EA', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={fromFa(icon)} size={size * 0.4} color={unlocked ? '#fff' : '#8A91B0'} />
      </View>
      {unlocked ? null : <Lock size={size} />}
    </View>
  );
}

/** A Legendary badge's crest (the same picture as the profile picture), darkened with a gold lock until earned. */
export function Crest({ path, earned, size = 64 }: { path: string; earned: boolean; size?: number }) {
  const s = Math.max(20, size * 0.3);
  return (
    <View style={{ width: size, height: size }}>
      <SvgUri uri={API_URL + path} width="100%" height="100%" opacity={earned ? 1 : 0.45} />
      {earned ? null : (
        <View style={{ position: 'absolute', right: 0, bottom: 0, width: s, height: s, borderRadius: s / 2, backgroundColor: '#0b0f1a', borderWidth: 1, borderColor: 'rgba(251,191,36,0.6)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="lock" size={s * 0.45} color="#fbbf24" />
        </View>
      )}
    </View>
  );
}

/** Any learner achievement, drawn as the old Achievements page did. */
export function AchievementArt({ a, size = 52 }: { a: { icon: string; color: string; tier?: string; badge: boolean; legendary?: boolean; theme?: string | null; unlocked: boolean }; size?: number }) {
  if (a.legendary && a.theme) return <Crest path={`/badge-art/${encodeURIComponent(a.theme)}.svg?d=16`} earned={a.unlocked} size={size * 1.15} />;
  if (a.badge) return <TierMedal icon={a.icon} tier={a.tier} unlocked={a.unlocked} size={size} />;
  return <AchCircle icon={a.icon} color={a.color} unlocked={a.unlocked} size={size} />;
}
