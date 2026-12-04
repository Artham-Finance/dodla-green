// The sign-in hero (prototype .lhero): the Dodla logo between two turmeric
// plants, the app name and a line under it.
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { T } from '@/components/ui';
import { C } from '@/constants/theme';

const LOGO = require('@/../assets/images/dodla-logo.jpg');

// a turmeric plant: three leaves rising from a knobbly rhizome (prototype sprig)
const SPRIG = `<svg viewBox="0 0 120 142" xmlns="http://www.w3.org/2000/svg">
  <path d="M60 114 C58 86 66 58 82 28 C84 60 75 90 65 114 Z" fill="#447F31"/>
  <path d="M58 114 C40 82 29 46 33 8 C52 34 65 72 63 112 Z" fill="#5E9A3F"/>
  <path d="M61 112 C51 78 42 46 35 13" stroke="#3B6E2A" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  <path d="M64 114 C74 86 92 60 113 42 C105 72 89 98 68 116 Z" fill="#7DB35A"/>
  <path d="M66 114 C80 94 96 68 111 46" stroke="#3B6E2A" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  <ellipse cx="33" cy="125" rx="15" ry="6.5" transform="rotate(-18 33 125)" fill="#B5763A"/>
  <ellipse cx="87" cy="126" rx="15" ry="6.5" transform="rotate(14 87 126)" fill="#B5763A"/>
  <ellipse cx="60" cy="123" rx="27" ry="11" fill="#C88C3F"/>
  <ellipse cx="69" cy="133" rx="12" ry="5.5" transform="rotate(8 69 133)" fill="#C88C3F"/>
  <path d="M47 116q2.5 6.5 0 13M60 113q2.5 8 0 17M73 115q2.5 6.5 0 13M30 120q2 4 0 9" stroke="#8E5C28" stroke-width="1.2" fill="none" opacity=".6" stroke-linecap="round"/>
  <circle cx="100" cy="129" r="5.8" fill="#F2A31B" stroke="#B5763A" stroke-width="1.6"/><circle cx="100" cy="129" r="2.6" fill="#F9C64F"/>
</svg>`;

export function LoginHero({ title, sub, logo = 104 }: { title?: string; sub?: string; logo?: number }) {
  return (
    <View style={s.hero}>
      <View style={s.art}>
        <SvgXml xml={SPRIG} width={78} height={92} />
        <Image source={LOGO} style={[s.logo, { width: logo, height: logo, borderRadius: logo / 2 }]} contentFit="cover" accessibilityLabel="Dodla Natural Products" />
        <View style={{ transform: [{ scaleX: -1 }] }}><SvgXml xml={SPRIG} width={78} height={92} /></View>
      </View>
      {title ? <T display w={800} size={28} center>{title}</T> : null}
      {sub ? <T size={14} color={C.muted} center>{sub}</T> : null}
    </View>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', gap: 8, paddingTop: 10 },
  art: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2 },
  logo: { width: 104, height: 104, borderRadius: 52, borderWidth: 1, borderColor: C.line, marginBottom: 2 },
});
