// Attached photos and PDFs: list a record's attachments, and show one full
// screen. Files are fetched with the session token (the server answers only
// the owner and Dodla staff).
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Loading, T } from '@/components/ui';
import { useSession } from '@/ctx';
import { api, API_BASE } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export interface Attachment { id: number; mime: string }
export type OwnerType = 'farmer' | 'advance' | 'payment' | 'purchase' | 'own_expense' | 'invoice' | 'supplier_repayment' | 'fund';

// the attachments of one record ([] while loading or when there are none)
export function useAttachments(type: OwnerType, id: number | null) {
  const { token } = useSession();
  const key = `${type}/${id}`;
  const [got, setGot] = useState<{ key: string; list: Attachment[] }>({ key: '', list: [] });
  useEffect(() => {
    if (!id) return;
    let live = true;
    api<Attachment[]>(`/attachments/${key}`, { token }).then(r => { if (live) setGot({ key, list: r }); }).catch(() => {});
    return () => { live = false; };
  }, [key, id, token]);
  const list = got.key === key ? got.list : [];
  return list;
}

// path: '/files/12' (an attachment) or '/documents/3' (a KYC document)
export function DocViewer({ path, mime, title, onClose }: { path: string | null; mime?: string; title: string; onClose: () => void }) {
  const { token } = useSession();
  const { t } = useI18n();
  const [webUri, setWebUri] = useState<string | null>(null);
  const isPdf = mime === 'application/pdf';
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!path || Platform.OS !== 'web') return;
    let url: string | null = null, live = true;
    fetch(API_BASE + path, { headers: { authorization: `Bearer ${token}` } }).then(r => r.blob()).then(b => {
      url = URL.createObjectURL(b);
      if (!live) return;
      if (isPdf) { globalThis.open?.(url, '_blank'); close.current(); } else setWebUri(url);
    }).catch(() => {});
    return () => { live = false; setWebUri(null); if (url && !isPdf) URL.revokeObjectURL(url); };
  }, [path, token, isPdf]);
  if (!path) return null;
  const source = Platform.OS === 'web' ? (webUri ? { uri: webUri } : null) : { uri: API_BASE + path, headers: { authorization: `Bearer ${token}` } };
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} presentationStyle="fullScreen">
      <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
        {isPdf && Platform.OS !== 'web'
          ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}><T color="#fff" center>PDF · {title}</T></View>
          : source ? <Image source={source} style={{ flex: 1 }} contentFit="contain" cachePolicy="none" accessibilityLabel={title} /> : <Loading />}
        <View style={{ padding: 12 }}>
          <Pressable onPress={onClose} accessibilityRole="button" style={{ alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#666' }}>
            <T w={700} size={16} color="#fff">{t('Close')} · {title}</T>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
