// Sign in (prototype renderLogin; reference s00): the top bar with EN / த,
// the logo between two turmeric plants, Master supplier | Dodla staff, the
// form card and the farmers note. No self-registration (4 Dec 2026): only
// accounts Dodla creates can sign in, so the prototype's "Register here" is gone.
// The demo sign-in chips of the prototype are not shown (production).
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/app-header';
import { LoginHero } from '@/components/sup/hero';
import { Btn, Card, ErrorBox, Field, Seg, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useSession } from '@/ctx';
import type { Kind } from '@/lib/api';
import { errText, useI18n } from '@/lib/i18n';

// Google Play asks for the privacy policy to be reachable inside the app.
const PRIVACY_URL = 'https://dodla.artham.app/privacy.html';

export default function SignIn() {
  const { signIn } = useSession();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<Kind>('supplier');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const staff = kind === 'staff';
  const t = (k: string) => (staff ? k : tr(k)); // the Dodla staff side stays in English

  async function submit() {
    if (!login.trim() || !password) { setError(t('Enter your user ID and password.')); return; }
    setBusy(true); setError('');
    try { await signIn(kind, login.trim(), password); }
    catch (e) { setError(staff ? (e as Error).message : errText(e, tr)); }
    finally { setBusy(false); }
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AppHeader lang={!staff} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[s.body, { paddingBottom: 32 + insets.bottom }]} keyboardShouldPersistTaps="handled">
          <LoginHero title="Dodla Green" sub={tr('Turmeric procurement through master suppliers')} />
          <Seg options={[{ value: 'supplier', label: tr('Master supplier') }, { value: 'staff', label: tr('Dodla staff') }] as const} value={kind}
            onChange={k => { setKind(k); setError(''); }} />
          <Card style={{ gap: 14 }}>
            <Field label={staff ? 'User ID' : t('User ID or mobile number')} value={login} onChangeText={setLogin} autoCapitalize="none" autoCorrect={false}
              autoComplete="username" textContentType="username" returnKeyType="next" />
            <Field label={t('Password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none"
              autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={submit} />
            <ErrorBox>{error}</ErrorBox>
            <Btn label={t('Sign in')} onPress={submit} busy={busy} />
            <T size={14} color={C.muted}>{staff ? 'You stay signed in on this phone until you sign out. Dodla staff accounts are created by your Admin.'
              : `${t('You stay signed in on this phone until you sign out.')} ${t('Forgot your password? Contact Dodla.')}`}</T>
          </Card>
          {!staff ? (
            <>
              <T size={14} color={C.muted} center>{t('New master supplier? Ask Dodla to create your account.')}</T>
              <T size={14} color={C.muted} center>{t('Farmers are registered by their master supplier. They do not need to sign in.')}</T>
            </>
          ) : null}
          <Pressable onPress={() => { WebBrowser.openBrowserAsync(PRIVACY_URL).catch(() => {}); }} accessibilityRole="link" hitSlop={8} style={{ alignSelf: 'center' }}>
            <T size={14} w={600} color={C.accent}>{tr('Privacy policy')}</T>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 16, gap: 16, maxWidth: 520, width: '100%', alignSelf: 'center' },
});
