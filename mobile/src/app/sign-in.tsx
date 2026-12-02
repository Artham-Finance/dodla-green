import { Link } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSession } from '@/ctx';
import type { Kind } from '@/lib/api';
import { usePalette } from '@/lib/use-palette';

// Same two doors as the web app: master suppliers, and Dodla staff.
export default function SignIn() {
  const c = usePalette();
  const { signIn } = useSession();
  const [kind, setKind] = useState<Kind>('supplier');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!login.trim() || !password) { setError('Enter your user ID and password.'); return; }
    setBusy(true); setError('');
    try { await signIn(kind, login.trim(), password); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  const input = [styles.input, { borderColor: c.line, backgroundColor: c.card, color: c.ink }];
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: c.bg }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <Image source={require('@/assets/images/dodla-logo.jpg')} style={styles.logo} resizeMode="contain" accessibilityLabel="Dodla Natural Products" />
            <Text style={[styles.h1, { color: c.ink }]}>Dodla Green</Text>
            <Text style={{ color: c.muted, textAlign: 'center' }}>Procurement through master suppliers</Text>
          </View>

          <View style={[styles.seg, { backgroundColor: c.sunk }]} accessibilityRole="tablist">
            {(['supplier', 'staff'] as const).map(k => (
              <Pressable key={k} onPress={() => { setKind(k); setError(''); }} accessibilityRole="tab" accessibilityState={{ selected: kind === k }}
                style={[styles.segBtn, kind === k && { backgroundColor: c.card }]}>
                <Text style={{ color: kind === k ? c.ink : c.muted, fontWeight: '600' }}>{k === 'supplier' ? 'Master supplier' : 'Dodla staff'}</Text>
              </Pressable>
            ))}
          </View>

          <View style={[styles.card, { backgroundColor: c.card, borderColor: c.line }]}>
            <Text style={[styles.label, { color: c.ink }]}>{kind === 'supplier' ? 'User ID or mobile number' : 'User ID'}</Text>
            <TextInput style={input} value={login} onChangeText={setLogin} autoCapitalize="none" autoCorrect={false}
              autoComplete="username" textContentType="username" returnKeyType="next" />
            <Text style={[styles.label, { color: c.ink }]}>Password</Text>
            <TextInput style={input} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none"
              autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={submit} />
            {error ? <Text style={[styles.error, { color: c.bad, backgroundColor: c.badSoft }]} accessibilityRole="alert">{error}</Text> : null}
            <Pressable onPress={submit} disabled={busy} accessibilityRole="button"
              style={({ pressed }) => [styles.btn, { backgroundColor: c.accent, opacity: pressed || busy ? 0.8 : 1 }]}>
              {busy ? <ActivityIndicator color={c.onAccent} /> : <Text style={[styles.btnText, { color: c.onAccent }]}>Sign in</Text>}
            </Pressable>
            <Text style={{ color: c.muted, fontSize: 13 }}>
              {kind === 'supplier' ? 'You stay signed in on this phone. Forgot your password? Contact Dodla.' : 'Dodla staff accounts are created by your Admin.'}
            </Text>
          </View>
          {kind === 'supplier' ? (
            <Link href="/register" asChild>
              <Pressable accessibilityRole="link" style={[styles.btn, { borderWidth: 1.5, borderColor: c.accent }]}>
                <Text style={[styles.btnText, { color: c.accent }]}>New master supplier? Register here</Text>
              </Pressable>
            </Link>
          ) : null}
          <Text style={{ color: c.muted, textAlign: 'center', fontSize: 13 }}>Farmers are registered by their master supplier. They do not need to sign in.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { padding: 20, gap: 16, maxWidth: 520, width: '100%', alignSelf: 'center' },
  hero: { alignItems: 'center', gap: 6, paddingVertical: 16 },
  logo: { width: 120, height: 60 },
  h1: { fontSize: 28, fontWeight: '700' },
  seg: { flexDirection: 'row', borderRadius: 12, padding: 4 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 9 },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 8 },
  label: { fontWeight: '600', marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 16 },
  error: { padding: 10, borderRadius: 8, overflow: 'hidden' },
  btn: { marginTop: 8, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  btnText: { fontSize: 16, fontWeight: '700' },
});
