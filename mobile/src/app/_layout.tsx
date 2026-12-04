import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import { NotoSans_400Regular, NotoSans_500Medium, NotoSans_600SemiBold, NotoSans_700Bold } from '@expo-google-fonts/noto-sans';
import { NotoSansTamil_400Regular, NotoSansTamil_500Medium, NotoSansTamil_600SemiBold, NotoSansTamil_700Bold } from '@expo-google-fonts/noto-sans-tamil';
import { Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold } from '@expo-google-fonts/sora';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { Toast } from '@/components/toast';
import { C } from '@/constants/theme';
import { SessionProvider, useSession } from '@/ctx';
import { LangProvider } from '@/lib/i18n';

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
  const { me, isLoading } = useSession();
  // Wait for the saved session before choosing a screen, so opening a link
  // (or reloading the website) on a signed-in page stays on that page.
  if (isLoading) return null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Protected guard={!!me}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!me}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="register" />
      </Stack.Protected>
    </Stack>
  );
}
