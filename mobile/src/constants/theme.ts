// Dodla Green palette, taken from the web app's CSS variables so the phone
// app and dodla.artham.app look like one product.

export const Colors = {
  light: {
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
    bad: '#B23636',
    badSoft: '#F7DEDE',
  },
  dark: {
    bg: '#0E1410',
    card: '#151D18',
    sunk: '#1E2822',
    ink: '#E5ECE6',
    muted: '#98A69C',
    line: '#2A362E',
    accent: '#86C995',
    accentSoft: '#1D3324',
    onAccent: '#0E1410',
    good: '#6CC994',
    goodSoft: '#173324',
    amber: '#E3AE55',
    amberSoft: '#3A2D16',
    bad: '#F08A8A',
    badSoft: '#3D1D1D',
  },
} as const;

export type Palette = { [K in keyof typeof Colors.light]: string };
