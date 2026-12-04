// The prototype's top bar (.top): logo and "Dodla Green" on the left; on the
// right the EN / த switch (suppliers and the sign-in screen), the gear
// (Dodla Admin only) and Sign out.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '@/constants/theme';
import { Icon, T } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

const LOGO = require('@/../assets/images/dodla-logo.jpg');

export function AppHeader({ lang = false, gear = false, onSignOut }: { lang?: boolean; gear?: boolean; onSignOut?: () => void }) {
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  return (
    <View style={[s.top, { paddingTop: insets.top + 10 }]}>
      <View style={s.in}>
        <View style={s.brand}>
          <Image source={LOGO} style={s.logo} contentFit="cover" accessibilityLabel="Dodla Natural Products" />
          <T display w={800} size={16.5} lines={1}>Dodla Green</T>
        </View>
        {lang ? <LangSwitch /> : null}
        {gear ? (
          <Pressable onPress={() => router.push('/account')} accessibilityRole="button" accessibilityLabel="Settings" style={({ pressed }) => [s.hbtn, pressed && { borderColor: C.accent }]}>
            <Icon name="gear" size={20} color={C.muted} />
          </Pressable>
        ) : null}
        {onSignOut ? (
          <Pressable onPress={onSignOut} accessibilityRole="button" style={({ pressed }) => [s.out, pressed && { backgroundColor: C.sunk }]}>
            <T w={600} size={14}>{t('Sign out')}</T>
          </Pressable>
        ) : null}
      </View>
    </View>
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
  out: { borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: C.card },
});
