import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { notify } from '@/lib/notify';
import { usePalette } from '@/lib/use-palette';

// Take a photo of a document, or choose one from the gallery. Returns the
// local file URI; the caller uploads it.
export async function pickPhoto(source: 'camera' | 'library'): Promise<string | null> {
  if (source === 'camera') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) {
      notify('Camera not allowed', 'Allow Dodla Green to use the camera in your phone’s Settings, or choose a photo from the gallery.');
      return null;
    }
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
  const r = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  return r.canceled || !r.assets?.[0] ? null : r.assets[0].uri;
}

// One document slot: a title, a thumbnail once picked, and two buttons.
export function PhotoSlot({ title, uri, done, onPicked, busy }: { title: string; uri?: string | null; done?: boolean; onPicked: (uri: string) => void; busy?: boolean }) {
  const c = usePalette();
  const pick = async (src: 'camera' | 'library') => { const u = await pickPhoto(src); if (u) onPicked(u); };
  return (
    <View style={[s.slot, { borderColor: c.line, backgroundColor: c.sunk }]}>
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={{ color: c.ink, fontWeight: '600' }}>{title}</Text>
        {done ? <Text style={{ color: c.good, fontWeight: '600' }}>✓ Added</Text> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <SmallBtn label="Camera" onPress={() => pick('camera')} disabled={busy} />
          <SmallBtn label="Gallery" onPress={() => pick('library')} disabled={busy} />
        </View>
      </View>
      {uri ? <Image source={{ uri }} style={s.thumb} contentFit="cover" accessibilityLabel={`${title} photo`} /> : null}
    </View>
  );
}

function SmallBtn({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const c = usePalette();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={({ pressed }) => [s.small, { borderColor: c.accent, opacity: pressed || disabled ? 0.6 : 1 }]}>
      <Text style={{ color: c.accent, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  slot: { flexDirection: 'row', gap: 12, borderWidth: 1, borderRadius: 12, padding: 12, alignItems: 'center' },
  thumb: { width: 64, height: 64, borderRadius: 8 },
  small: { borderWidth: 1.5, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 12 },
});
