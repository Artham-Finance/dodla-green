// The prototype's top bar (.top): logo and "Dodla Green" on the left; on the
// right the EN / த switch (suppliers and the sign-in screen), the gear
// (Dodla Admin only) and Sign out.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '@/constants/theme';
import { Icon, Sheet, T } from '@/components/ui';
import type { IconName } from '@/constants/icons';
import { useI18n } from '@/lib/i18n';

const LOGO = require('@/../assets/images/dodla-logo.jpg');

export function AppHeader({ lang = false, gear = false, onSignOut }: { lang?: boolean; gear?: boolean; onSignOut?: () => void }) {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const [settings, setSettings] = useState(false);
  return (
    <View style={[s.top, { paddingTop: insets.top + 10 }]}>
      <View style={s.in}>
        <View style={s.brand}>
          <Image source={LOGO} style={s.logo} contentFit="cover" accessibilityLabel="Dodla Natural Products" />
          <T display w={800} size={16.5} lines={1}>Dodla Green</T>
        </View>
        {lang ? <LangSwitch /> : null}
        {gear ? (
          <Pressable onPress={() => setSettings(true)} accessibilityRole="button" accessibilityLabel="Settings" style={({ pressed }) => [s.hbtn, pressed && { borderColor: C.accent }]}>
            <Icon name="gear" size={20} color={C.muted} />
          </Pressable>
        ) : null}
        {onSignOut ? (
          <Pressable onPress={onSignOut} accessibilityRole="button" style={({ pressed }) => [s.out, pressed && { backgroundColor: C.sunk }]}>
            <T w={600} size={14}>{t('Sign out')}</T>
          </Pressable>
        ) : null}
      </View>
      {gear ? <SettingsSheet visible={settings} onClose={() => setSettings(false)} /> : null}
    </View>
  );
}

// The gear's sheet (Admin only): Users and Masters (prototype dwSettings, d15).
function SettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const go = (href: '/account/users' | '/account/masters') => { onClose(); router.push(href); };
  const item = (icon: IconName, title: string, sub: string, href: '/account/users' | '/account/masters') => (
    <Pressable onPress={() => go(href)} accessibilityRole="button" style={({ pressed }) => [s.setRow, pressed && { backgroundColor: C.sunk }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name={icon} size={20} /><T display w={700} size={17}>{title}</T></View>
        <T size={14} color={C.muted}>{sub}</T>
      </View>
      <T w={700} color={C.ink}>›</T>
    </Pressable>
  );
  return (
    <Sheet visible={visible} onClose={onClose} title="Settings" sub="Admin only">
      {item('users', 'Users', 'Dodla staff accounts, roles and passwords', '/account/users')}
      {item('ledger', 'Masters', 'Raw materials, expense categories, Dodla bank accounts', '/account/masters')}
    </Sheet>
  );
}

// .lang: EN | த, the chosen one white on the sunk track
export function LangSwitch() {
  const { lang, setLang } = useI18n();
  return (
    <View style={s.lang} accessibilityRole="radiogroup" accessibilityLabel="Language">
      {([['en', 'EN', 'English'], ['ta', 'த', 'தமிழ்']] as const).map(([v, label, name]) => {
        const on = lang === v;
        return (
          <Pressable key={v} onPress={() => setLang(v)} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ selected: on }}
            style={[s.langBtn, on && { backgroundColor: C.card }]}>
            <T w={700} size={13} color={on ? C.ink : C.muted} style={v === 'ta' ? { fontFamily: 'NotoSansTamil_700Bold' } : undefined}>{label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  top: { backgroundColor: C.card, borderBottomWidth: 1, borderColor: C.line },
  in: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 10, width: '100%', maxWidth: 520, alignSelf: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginRight: 'auto', minWidth: 0, flexShrink: 1 },
  logo: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: C.line },
  lang: { flexDirection: 'row', backgroundColor: C.sunk, borderRadius: 10, padding: 3 },
  langBtn: { paddingVertical: 5, paddingHorizontal: 9, borderRadius: 7, minWidth: 34, alignItems: 'center' },
  hbtn: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16 },
  out: { borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: C.card },
});
