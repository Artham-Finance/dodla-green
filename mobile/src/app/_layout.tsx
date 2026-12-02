import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { SessionProvider, useSession } from '@/ctx';
import { LangProvider } from '@/lib/i18n';

// Keep the splash up until the saved session has been checked, so a signed-in
// user never sees the sign-in screen flash first.
SplashScreen.preventAutoHideAsync();

export default function Root() {
  const scheme = useColorScheme();
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <LangProvider>
        <SessionProvider>
          <SplashController />
          <RootNavigator />
        </SessionProvider>
      </LangProvider>
    </ThemeProvider>
  );
}

function SplashController() {
  const { isLoading } = useSession();
  useEffect(() => { if (!isLoading) SplashScreen.hide(); }, [isLoading]);
  return null;
}

function RootNavigator() {
  const { me, isLoading } = useSession();
  // Wait for the saved session before choosing a screen, so opening a link
  // (or reloading the website) on a signed-in page stays on that page.
  if (isLoading) return null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!me}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!me}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="register" options={{ headerShown: true, title: 'Register', headerBackTitle: 'Sign in' }} />
      </Stack.Protected>
    </Stack>
  );
}
