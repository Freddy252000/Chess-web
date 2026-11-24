import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { imgUrl, pub } from './api';
import { applyFavicon, applyTheme } from './theme';
import type { SiteInfo } from './types';

/**
 * Site settings (name, logo, colours, contact info…) for the whole app – website and admin panel.
 * The last theme is cached in localStorage so returning visitors don't see the default colours flash first.
 */
const CACHE = 'ca_brand';
const FALLBACK: SiteInfo = { settings: { academyName: 'Chess Academy' }, stats: { students: 0, coaches: 0, events: 0, podiums: 0 } };

function cached(): SiteInfo {
  try {
    const s = JSON.parse(localStorage.getItem(CACHE) ?? 'null');
    if (s && typeof s === 'object') return { ...FALLBACK, settings: { ...FALLBACK.settings, ...s } };
  } catch { /* ignore */ }
  return FALLBACK;
}

interface SiteState { info: SiteInfo; loaded: boolean; reload: () => Promise<void> }
const Ctx = createContext<SiteState>({ info: FALLBACK, loaded: false, reload: async () => {} });

export function SiteProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<SiteInfo>(cached);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    try { setInfo(await pub.site()); } catch { /* keep cached / defaults */ } finally { setLoaded(true); }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const s = info.settings;
  useEffect(() => {
    applyTheme(s);
    applyFavicon(imgUrl(s.logo));
    try {
      const { academyName, logo, primaryColor, accentColor, secondaryColor } = s;
      localStorage.setItem(CACHE, JSON.stringify({ academyName, logo, primaryColor, accentColor, secondaryColor }));
    } catch { /* private mode */ }
  }, [s]);

  return <Ctx.Provider value={{ info, loaded, reload }}>{children}</Ctx.Provider>;
}

export const useSiteState = () => useContext(Ctx);
/** settings + stats of the public site */
export const useSite = () => useContext(Ctx).info;

/** the square logo tile: uploaded logo, or the default chess knight */
export function BrandMark({ logo, size }: { logo?: string; size?: number }) {
  const style = size ? { width: size, height: size, fontSize: size * 0.58 } : undefined;
  return logo
    ? <span className="brand-mark has-logo" style={style}><img src={imgUrl(logo)} alt="" /></span>
    : <span className="brand-mark" style={style} aria-hidden="true">♞</span>;
}
