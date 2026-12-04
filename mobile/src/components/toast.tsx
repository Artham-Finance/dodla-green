import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '@/constants/theme';
import { T } from '@/components/ui';
import { onToast } from '@/lib/notify';

// .toast: bottom centre, above the tab bar, dark ink, white text, 3.2 s
export function Toast() {
  const [text, setText] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    onToast(t => { setText(t); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setText(''), 3200); });
    return () => onToast(null);
  }, []);
  if (!text) return null;
  return (
    <View pointerEvents="none" style={[s.wrap, { bottom: 96 + insets.bottom }]} accessibilityLiveRegion="polite" accessibilityRole="alert">
      <View style={s.pill}><T w={600} size={14} color={C.bg} center>{text}</T></View>
    </View>
  );
}
const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 80 },
  pill: { backgroundColor: C.ink, paddingVertical: 11, paddingHorizontal: 18, borderRadius: 999, maxWidth: 480, shadowColor: '#14201A', shadowOpacity: 0.2, shadowRadius: 15, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
});
