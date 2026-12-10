import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import { API_BASE } from '@/lib/api';
import type { SupplierDetail } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

type Doc = NonNullable<SupplierDetail['documents']>[number];

// Files are fetched with the session token; the server answers only the owner
// or staff allowed to see them, and sends `cache-control: private, no-store`.
function useSource(path: string, key: string) {
  const { token } = useSession();
  return { uri: `${API_BASE}${path}`, headers: { authorization: `Bearer ${token}` }, cacheKey: key };
}

// On the website a PDF opens in a new tab (fetched with the token first).
async function openPdfOnWeb(url: string, token: string | null) {
  if (Platform.OS !== 'web') return;
  const r = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  const href = URL.createObjectURL(await r.blob());
  window.open(href, '_blank');
}

function Viewer({ open, onClose, source, label }: { open: boolean; onClose: () => void; source: ReturnType<typeof useSource>; label: string }) {
  return (
    <Modal visible={open} animationType="fade" onRequestClose={onClose} presentationStyle="fullScreen">
      <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
        <Image source={source} style={{ flex: 1 }} contentFit="contain" cachePolicy="memory" />
        <View style={{ padding: 12 }}>
          <Pressable onPress={onClose} accessibilityRole="button" style={s.close}>
            <T w={700} size={16} color="#fff">Close · {label}</T>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

// A KYC document as the prototype shows it on a phone: a plain button with a
// document icon and its name; a photo opens full screen.
export function DocThumb({ doc }: { doc: Doc }) {
  const { token } = useSession();
  const [open, setOpen] = useState(false);
  const source = useSource(`/documents/${doc.id}`, `doc-${doc.id}`);
  const isPdf = doc.mime === 'application/pdf';
  const canOpen = !isPdf || Platform.OS === 'web';
  const label = doc.type === 'Cancelled cheque or ID proof' ? 'Cancelled cheque' : doc.type;
  return (
    <>
      <Pressable disabled={!canOpen} onPress={() => (isPdf ? openPdfOnWeb(source.uri, token) : setOpen(true))} accessibilityRole="button" accessibilityLabel={`${doc.type}${isPdf ? ', PDF' : ''}`}
        style={({ pressed }) => [s.btn, pressed && { backgroundColor: C.sunk }]}>
        <Icon name="doc" size={16} color={C.ink} />
        <T w={600} size={15.5}>{label}</T>
      </Pressable>
      <Viewer open={open} onClose={() => setOpen(false)} source={source} label={doc.type} />
    </>
  );
}

// Photos attached to a record (invoice copy, payment proof): shown like the
// prototype's .thumb, full width; tap for full screen.
type Att = { id: number; mime: string };
export function Attachments({ type, id, label }: { type: 'farmer' | 'advance' | 'payment' | 'purchase' | 'own_expense' | 'invoice' | 'fund' | 'supplier_repayment'; id: number; label: string }) {
  const { data } = useLoad<Att[]>(`/attachments/${type}/${id}`);
  if (!data?.length) return null;
  return <>{data.map(a => <AttImage key={a.id} a={a} label={label} />)}</>;
}
function AttImage({ a, label }: { a: Att; label: string }) {
  const { token } = useSession();
  const [open, setOpen] = useState(false);
  const source = useSource(`/files/${a.id}`, `file-${a.id}`);
  if (a.mime === 'application/pdf') {
    return (
      <Pressable disabled={Platform.OS !== 'web'} onPress={() => openPdfOnWeb(source.uri, token)} accessibilityRole="button" style={({ pressed }) => [s.btn, pressed && { backgroundColor: C.sunk }]}>
        <Icon name="doc" size={16} color={C.ink} /><T w={600} size={15.5}>{label} (PDF)</T>
      </Pressable>
    );
  }
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="imagebutton" accessibilityLabel={label} style={s.thumb}>
        <Image source={source} style={{ width: '100%', height: 260 }} contentFit="contain" cachePolicy="memory" />
      </Pressable>
      <Viewer open={open} onClose={() => setOpen(false)} source={source} label={label} />
    </>
  );
}

const s = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, alignSelf: 'flex-start' },
  thumb: { borderWidth: 1, borderColor: C.line, borderRadius: 12, backgroundColor: C.card, overflow: 'hidden' },
  close: { alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#666' },
});
