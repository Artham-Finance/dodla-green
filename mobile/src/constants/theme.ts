// Dodla Green design tokens, copied from the web prototype's CSS (:root in
// dodla-farm-connect.html). The prototype is light only (color-scheme: light),
// so the app is too: it does not follow the phone's dark mode.

export const C = {
  bg: '#F3F6F2',
  card: '#FFFFFF',
  sunk: '#E8EDE7',
  ink: '#15201A',
  muted: '#5A675E',
  line: '#D7DFD6',
  accent: '#2C5A36',
  accentSoft: '#E1EDE3',
  onAccent: '#FFFFFF',
  good: '#1F7A4A',
  goodSoft: '#DDF0E4',
  amber: '#A86A12',
  amberSoft: '#F7ECD6',
  warn: '#B4531B',
  warnSoft: '#F8E4D7',
  bad: '#B23636',
  badSoft: '#F7DEDE',
  greySoft: '#E6E9ED',
  fundIn: '#00B050', // Own account: funds received from Dodla (client colour)
  backdrop: 'rgba(15,25,18,0.38)',
} as const;

// Kept for older imports: one palette, light.
export const Colors = { light: C, dark: C } as const;
export type Palette = { [K in keyof typeof C]: string };

// Fonts: Sora for headings and big figures (--f-display), Noto Sans for text
// (--f-body; Noto Sans Tamil when the app is in Tamil), JetBrains Mono for
// codes (--f-mono). Loaded in app/_layout.tsx.
export type Weight = 400 | 500 | 600 | 700 | 800;
const BODY: Record<Weight, string> = { 400: 'NotoSans_400Regular', 500: 'NotoSans_500Medium', 600: 'NotoSans_600SemiBold', 700: 'NotoSans_700Bold', 800: 'NotoSans_700Bold' };
const TAMIL: Record<Weight, string> = { 400: 'NotoSansTamil_400Regular', 500: 'NotoSansTamil_500Medium', 600: 'NotoSansTamil_600SemiBold', 700: 'NotoSansTamil_700Bold', 800: 'NotoSansTamil_700Bold' };
const DISPLAY: Record<Weight, string> = { 400: 'Sora_600SemiBold', 500: 'Sora_600SemiBold', 600: 'Sora_600SemiBold', 700: 'Sora_700Bold', 800: 'Sora_800ExtraBold' };
export const MONO = 'JetBrainsMono_500Medium';

export const fontFor = (w: Weight, opts: { display?: boolean; tamil?: boolean } = {}) =>
  opts.display && !opts.tamil ? DISPLAY[w] : opts.tamil ? TAMIL[w] : BODY[w];
