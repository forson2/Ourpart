/**
 * Files in a chat, shown in place: a photo (tap for a full-screen viewer with Share), a voice note or other sound
 * (a play button, a bar and the time), and the recorder for new voice notes. Files load with the signed-in
 * account's token (on the web as a blob, since a web <img> can't send headers).
 */
import { useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { font, palette } from '@/constants/theme';
import { fgc } from '@/lib/appearance';
import { fileSource, type MessageFile } from '@/lib/messages';

/** The file's address to show it: on a phone the address and header, on the web a blob address made after loading it. */
function useSource(token: string | null, f: MessageFile) {
  const src = fileSource(token, f);
  const [web, setWeb] = useState<string | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let url = '';
    let alive = true;
    fetch(src.uri, { headers: src.headers }).then((r) => (r.ok ? r.blob() : null)).then((b) => {
      if (!b || !alive) return;
      url = URL.createObjectURL(b);
      setWeb(url);
    }).catch(() => {});
    return () => { alive = false; if (url) URL.revokeObjectURL(url); };
  }, [src.uri]); // eslint-disable-line react-hooks/exhaustive-deps
  return Platform.OS === 'web' ? (web ? { uri: web } : null) : src;
}

export function ChatPhoto({ token, file, mine, onShare }: { token: string | null; file: MessageFile; mine: boolean; onShare: () => void }) {
  const source = useSource(token, file);
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="imagebutton" accessibilityLabel={`Photo ${file.name}. Open`} style={[styles.photo, mine && { borderColor: 'rgba(255,255,255,0.3)' }]}>
        {source ? <Image source={source} style={styles.photoImg} contentFit="cover" transition={160} /> : <View style={[styles.photoImg, { backgroundColor: palette.line }]} />}
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <View style={styles.viewer}>
          {source ? <Image source={source} style={styles.viewerImg} contentFit="contain" /> : null}
          <View style={[styles.viewerBar, { paddingTop: insets.top + 8 }]}>
            <Text style={styles.viewerName} numberOfLines={1}>{file.name}</Text>
            <Pressable onPress={onShare} hitSlop={10} accessibilityRole="button" accessibilityLabel="Save or share the photo" style={styles.viewerBtn}>
              <Icon name="share" size={20} color="#fff" stroke={2} />
            </Pressable>
            <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close" style={styles.viewerBtn}>
              <Icon name="x" size={22} color="#fff" stroke={2.2} />
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function ChatAudio({ token, file, mine }: { token: string | null; file: MessageFile; mine: boolean }) {
  const source = useSource(token, file);
  const player = useAudioPlayer(source ?? undefined);
  const st = useAudioPlayerStatus(player);
  useEffect(() => {
    if (st.didJustFinish) { player.pause(); void player.seekTo(0); }
  }, [st.didJustFinish, player]);
  const voice = /^voice-note/i.test(file.name);
  const ink = mine ? fgc('#fff') : palette.ink;
  const p = st.duration ? Math.min(1, st.currentTime / st.duration) : 0;
  return (
    <View style={styles.audio}>
      <Pressable
        onPress={() => (st.playing ? player.pause() : player.play())}
        disabled={!source}
        accessibilityRole="button"
        accessibilityLabel={`${st.playing ? 'Pause' : 'Play'} ${voice ? 'voice note' : file.name}`}
        style={[styles.play, { backgroundColor: mine ? 'rgba(255,255,255,0.22)' : palette.blueSoft }]}
      >
        <Icon name={st.playing ? 'pause' : 'play'} size={18} color={mine ? fgc('#fff') : palette.blue} stroke={2.2} />
      </Pressable>
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={[styles.audioName, { color: ink }]} numberOfLines={1}>{voice ? 'Voice note' : file.name}</Text>
        <View style={[styles.track, { backgroundColor: mine ? 'rgba(255,255,255,0.3)' : palette.line }]}>
          <View style={[styles.fill, { width: `${p * 100}%`, backgroundColor: mine ? '#fff' : palette.blue }]} />
        </View>
        <Text style={[styles.audioTime, { color: mine ? fgc('rgba(255,255,255,0.8)') : palette.inkMuted }]}>
          {st.duration ? `${mmss(st.currentTime)} / ${mmss(st.duration)}` : file.size_text}
        </Text>
      </View>
    </View>
  );
}

/** The voice note recorder that takes the place of the message box while recording. */
export function useVoiceNote(onDone: (f: { uri: string; name: string; mimeType: string; file?: Blob }) => void, onError: (m: string) => void) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [on, setOn] = useState(false);
  const [secs, setSecs] = useState(0);
  const t0 = useRef(0);
  const stopRef = useRef<(send: boolean) => Promise<void>>(async () => {});
  useEffect(() => {
    if (!on) return;
    const h = setInterval(() => {
      const s = Math.floor((Date.now() - t0.current) / 1000);
      setSecs(s);
      if (s >= 300) void stopRef.current(true);
    }, 300);
    return () => clearInterval(h);
  }, [on]);
  const start = async () => {
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) return onError('Eschool needs the microphone to record. Allow it in Settings.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      t0.current = Date.now();
      setSecs(0);
      setOn(true);
    } catch {
      onError('The recording could not start.');
    }
  };
  const stop = async (send: boolean) => {
    if (!on) return;
    setOn(false);
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    } catch { /* already stopped */ }
    const uri = recorder.uri;
    if (!send || !uri) return;
    if (Date.now() - t0.current < 800) return onError('Hold on a little longer to record.');
    const web = Platform.OS === 'web';
    const blob = web ? await fetch(uri).then((r) => r.blob()).catch(() => undefined) : undefined;
    const ext = web ? (blob?.type.includes('mp4') ? 'm4a' : 'webm') : 'm4a';
    onDone({ uri, name: `voice-note-${Date.now()}.${ext}`, mimeType: web ? (blob?.type || 'audio/webm').split(';')[0] : 'audio/mp4', file: blob });
  };
  useEffect(() => { stopRef.current = stop; });
  return { on, secs, start, stop };
}

export function RecordingBar({ secs, onCancel, onSend, bottom }: { secs: number; onCancel: () => void; onSend: () => void; bottom: number }) {
  const reduce = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!reduce) pulse.set(withRepeat(withTiming(0.35, { duration: 700 }), -1, true));
  }, [pulse, reduce]);
  const dot = useAnimatedStyle(() => ({ opacity: pulse.get() }));
  return (
    <View style={[styles.rec, { paddingBottom: bottom + 10 }]} accessibilityRole="summary" accessibilityLabel={`Recording, ${mmss(secs)}`}>
      <Animated.View style={[styles.recDot, dot]} />
      <Text style={styles.recTime}>{mmss(secs)}</Text>
      <Text style={styles.recHint}>Recording a voice note</Text>
      <View style={{ flex: 1 }} />
      <Pressable onPress={onCancel} hitSlop={8} accessibilityRole="button" accessibilityLabel="Cancel the voice note" style={styles.recCancel}>
        <Icon name="trash" size={20} color={palette.danger} stroke={2} />
      </Pressable>
      <Pressable onPress={onSend} accessibilityRole="button" accessibilityLabel="Send the voice note" style={styles.recSend}>
        <Icon name="arrowRight" size={20} color="#fff" stroke={2.4} />
      </Pressable>
    </View>
  );
}

/** A file on its way: its name and a bar that fills. */
export function Uploading({ name, p, failed, onRetry, onDrop }: { name: string; p: number; failed?: boolean; onRetry: () => void; onDrop: () => void }) {
  return (
    <View style={styles.upRow}>
      <View style={styles.up}>
        <Text style={styles.upName} numberOfLines={1}>{name}</Text>
        <View style={styles.upTrack}><View style={[styles.upFill, { width: `${Math.round(p * 100)}%` }]} /></View>
      </View>
      <Text style={styles.upMeta}>
        {failed ? (
          <>
            Not sent · <Text style={styles.upLink} onPress={onRetry} accessibilityRole="button">Try again</Text> · <Text style={styles.upLink} onPress={onDrop} accessibilityRole="button">Remove</Text>
          </>
        ) : `Sending… ${Math.round(p * 100)}%`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: palette.line },
  photoImg: { width: 220, height: 200 },
  viewer: { flex: 1, backgroundColor: 'rgba(6,8,18,0.96)', justifyContent: 'center' },
  viewerImg: { width: '100%', height: '80%' },
  viewerBar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 10 },
  viewerName: { flex: 1, color: '#fff', fontFamily: font.textSemi, fontSize: 15 },
  viewerBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  audio: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 210 },
  play: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  audioName: { fontFamily: font.textSemi, fontSize: 14 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4 },
  audioTime: { fontFamily: font.textMedium, fontSize: 12 },
  rec: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 10, backgroundColor: palette.surface, borderTopWidth: 1, borderTopColor: palette.line },
  recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: palette.danger },
  recTime: { fontFamily: font.textBold, fontSize: 16, color: palette.ink, fontVariant: ['tabular-nums'] },
  recHint: { fontFamily: font.textMedium, fontSize: 13, color: palette.inkMuted },
  recCancel: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  recSend: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.blue },
  upRow: { alignItems: 'flex-end', marginTop: 8, paddingHorizontal: 16 },
  up: { width: 230, padding: 12, borderRadius: 16, borderTopRightRadius: 4, backgroundColor: palette.blue, gap: 8 },
  upName: { color: '#fff', fontFamily: font.textSemi, fontSize: 14 },
  upTrack: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  upFill: { height: 5, backgroundColor: '#fff' },
  upMeta: { fontFamily: font.textMedium, fontSize: 12, color: palette.inkMuted, marginTop: 4 },
  upLink: { color: palette.blue, fontFamily: font.textBold },
});
