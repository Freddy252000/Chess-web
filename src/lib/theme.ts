import type { Settings } from './types';

/**
 * Brand colours chosen by the admin → CSS variables on <html>.
 * Only three colours are picked; the darker / lighter shades are derived here so any colour looks right.
 */
export const DEFAULT_THEME = { primaryColor: '#1B4332', accentColor: '#F0D9B5', secondaryColor: '#B58863' };

export const PRESETS: { name: string; primaryColor: string; accentColor: string; secondaryColor: string }[] = [
  { name: 'Classic green', ...DEFAULT_THEME },
  { name: 'Royal blue', primaryColor: '#1E3A8A', accentColor: '#FDE68A', secondaryColor: '#B45309' },
  { name: 'Burgundy', primaryColor: '#7F1D1D', accentColor: '#FDE7C7', secondaryColor: '#A16207' },
  { name: 'Midnight', primaryColor: '#1F2937', accentColor: '#E5E7EB', secondaryColor: '#9CA3AF' },
  { name: 'Purple', primaryColor: '#4C1D95', accentColor: '#EDE9FE', secondaryColor: '#B45309' },
  { name: 'Teal', primaryColor: '#115E59', accentColor: '#CCFBF1', secondaryColor: '#B8860B' },
];

const isHex = (s?: string) => !!s && /^#[0-9a-f]{6}$/i.test(s);

type HSL = [number, number, number];
function toHsl(hex: string): HSL {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}
const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const hsl = ([h, s, l]: HSL) => `hsl(${Math.round(h)} ${clamp(s).toFixed(1)}% ${clamp(l).toFixed(1)}%)`;

/** relative luminance 0..1 */
export function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
/** WCAG contrast ratio against white */
export const contrastWithWhite = (hex: string) => 1.05 / (luminance(hex) + 0.05);

export function themeVars(s: Partial<Settings>): Record<string, string> {
  const primary = isHex(s.primaryColor) ? s.primaryColor! : DEFAULT_THEME.primaryColor;
  const accent = isHex(s.accentColor) ? s.accentColor! : DEFAULT_THEME.accentColor;
  const secondary = isHex(s.secondaryColor) ? s.secondaryColor! : DEFAULT_THEME.secondaryColor;
  const [h, sat, l] = toHsl(primary);
  const [ah, as, al] = toHsl(accent);
  return {
    '--green': primary,
    '--green-dark': hsl([h, sat, Math.min(l * 0.55, 16)]),          // sidebar, footer – always dark enough for light text
    '--green-mid': hsl([h, sat * 0.9, clamp(l + 12, 22, 45)]),     // hover, active nav
    '--mint': hsl([h, Math.max(sat * 0.75, 35), clamp(l + 32, 48, 62)]), // charts, focus ring
    '--cream': accent,
    '--cream-soft': hsl([ah, as, clamp(al + (100 - al) * 0.75, 94, 98)]), // tinted page sections
    '--brown': secondary,
    '--on-green': luminance(primary) > 0.45 ? '#1A1A2E' : '#FFFFFF',
    '--on-cream': luminance(accent) > 0.35 ? hsl([h, sat, Math.min(l * 0.55, 16)]) : '#FFFFFF',
  };
}

export function applyTheme(s: Partial<Settings>) {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(themeVars(s))) root.style.setProperty(k, v);
}

/** browser-tab icon: the uploaded logo, or the default knight */
export function applyFavicon(url?: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
  link.href = url || '/favicon.svg';
  link.type = url ? '' : 'image/svg+xml';
}
