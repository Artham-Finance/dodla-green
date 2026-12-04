import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import { NotoSans_400Regular, NotoSans_500Medium, NotoSans_600SemiBold, NotoSans_700Bold } from '@expo-google-fonts/noto-sans';
import { NotoSansTamil_400Regular, NotoSansTamil_500Medium, NotoSansTamil_600SemiBold, NotoSansTamil_700Bold } from '@expo-google-fonts/noto-sans-tamil';
import { Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold } from '@expo-google-fonts/sora';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Toast } from '@/components/toast';
import { C } from '@/constants/theme';
import { AppHeader } from '@/components/app-header';
import { Btn, T } from '@/components/ui';
import { SessionProvider, useSession } from '@/ctx';
import { LangProvider, useI18n } from '@/lib/i18n';

// Keep the splash up until the fonts are in and the saved session has been
// checked, so a signed-in user never sees the sign-in screen flash first.
SplashScreen.preventAutoHideAsync();

// The prototype is light only.
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, card: C.card, text: C.ink, border: C.line, primary: C.accent } };

export default function Root() {
  const [fontsLoaded, fontError] = useFonts({
    Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold,
    NotoSans_400Regular, NotoSans_500Medium, NotoSans_600SemiBold, NotoSans_700Bold,
    NotoSansTamil_400Regular, NotoSansTamil_500Medium, NotoSansTamil_600SemiBold, NotoSansTamil_700Bold,
    JetBrainsMono_500Medium,
  });
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="dark" />
      <LangProvider>
        <SessionProvider>
          <SplashController ready={fontsLoaded || !!fontError} />
          {fontsLoaded || fontError ? <RootNavigator /> : null}
          <Toast />
        </SessionProvider>
      </LangProvider>
    </ThemeProvider>
  );
}

function SplashController({ ready }: { ready: boolean }) {
  const { isLoading } = useSession();
  useEffect(() => { if (ready && !isLoading) SplashScreen.hide(); }, [ready, isLoading]);
  return null;
}

function RootNavigator() {
  const { me, isLoading, unreachable } = useSession();
  // Wait for the saved session before choosing a screen, so opening a link
  // (or reloading the website) on a signed-in page stays on that page.
  if (isLoading) return null;
  // A saved session that could not be checked (no network): never send the
  // user back to sign in for that, offer to try again.
  if (!me && unreachable) return <Reconnect />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Protected guard={!!me}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!me}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );
}

function Reconnect() {
  const { refresh, signOut } = useSession();
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AppHeader lang onSignOut={() => { signOut(); }} />
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <T center color={C.muted}>{t('Could not reach Dodla. Check the internet connection and try again.')}</T>
        <Btn label={t('Try again')} busy={busy} onPress={() => { setBusy(true); refresh().catch(() => {}).finally(() => setBusy(false)); }} />
      </View>
    </View>
  );
}
