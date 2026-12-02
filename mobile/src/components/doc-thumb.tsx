import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '@/ctx';
import { API_BASE } from '@/lib/api';
import type { SupplierDetail } from '@/lib/types';
import { usePalette } from '@/lib/use-palette';

type Doc = NonNullable<SupplierDetail['documents']>[number];

// A KYC document: a thumbnail (photos) or a tile (PDF). Tapping a photo opens
// it full screen. Images are fetched with the session token; the server
// answers only the owner or staff allowed to see documents, and sends
// `cache-control: private, no-store`.
export function DocThumb({ doc }: { doc: Doc }) {
  const c = usePalette();
  const { token } = useSession();
  const [open, setOpen] = useState(false);
  const source = { uri: `${API_BASE}/documents/${doc.id}`, headers: { authorization: `Bearer ${token}` }, cacheKey: `doc-${doc.id}` };
  const isPdf = doc.mime === 'application/pdf';
  return (
    <>
      <Pressable onPress={() => !isPdf && setOpen(true)} accessibilityRole={isPdf ? 'text' : 'imagebutton'} accessibilityLabel={`${doc.type}${isPdf ? ', PDF' : ', open photo'}`}
        style={[s.tile, { borderColor: c.line, backgroundColor: c.sunk }]}>
        {isPdf ? <Text style={{ color: c.muted, fontWeight: '700' }}>PDF</Text> : <Image source={source} style={s.img} contentFit="cover" cachePolicy="memory" />}
        <Text style={[s.cap, { color: c.ink }]} numberOfLines={2}>{doc.type}</Text>
      </Pressable>
      <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)} presentationStyle="fullScreen">
        <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
          <Image source={source} style={{ flex: 1 }} contentFit="contain" cachePolicy="memory" />
          <View style={{ padding: 12 }}>
            <Pressable onPress={() => setOpen(false)} accessibilityRole="button" style={s.close}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Close · {doc.type}</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  tile: { width: 104, borderWidth: 1, borderRadius: 10, padding: 6, gap: 4, alignItems: 'center', minHeight: 110, justifyContent: 'center' },
  img: { width: 90, height: 70, borderRadius: 6 },
  cap: { fontSize: 11, textAlign: 'center' },
  close: { alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#666' },
});
