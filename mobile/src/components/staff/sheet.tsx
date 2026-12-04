// The prototype's detail sheet on a phone (.dw .panel; dwHead): rises from the
// bottom, a title (Sora, or monospaced for an invoice number) with a muted
// line under it, an optional pill, and the round × on the right.
import type { PropsWithChildren, ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, T } from '@/components/ui';
import { C } from '@/constants/theme';

export function DwSheet({ visible, onClose, title, sub, mono, right, children }: PropsWithChildren<{ visible: boolean; onClose: () => void; title: string; sub?: ReactNode; mono?: boolean; right?: ReactNode }>) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.wrap}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[s.sheet, { paddingBottom: 18 + insets.bottom }]}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
            <View style={s.head}>
              <View style={{ flex: 1, minWidth: 0 }}>
                {mono ? <T mono size={24} role="header">{title}</T> : <T display w={800} size={22} role="header">{title}</T>}
                {sub ? (typeof sub === 'string' ? <T size={14} color={C.muted} style={{ marginTop: 3 }}>{sub}</T> : <View style={{ marginTop: 3 }}>{sub}</View>) : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {right}
                <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} style={s.x}><Icon name="x" size={18} color={C.muted} /></Pressable>
              </View>
            </View>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: C.backdrop },
  sheet: { width: '100%', maxWidth: 480, maxHeight: '94%', backgroundColor: C.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 18, paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  x: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: C.sunk },
});
