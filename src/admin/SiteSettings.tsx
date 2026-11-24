import { FormEvent, useEffect, useState } from 'react';
import { cms } from '../lib/api';
import { BrandMark, useSiteState } from '../lib/site';
import { applyTheme, contrastWithWhite, DEFAULT_THEME, PRESETS } from '../lib/theme';
import { useApi } from '../lib/useApi';
import { Async, Badge, Card, Field, Icon, ImageInput, useAction } from '../lib/ui';
import type { Settings } from '../lib/types';

const GROUPS: { title: string; fields: [string, string, ('text' | 'textarea' | 'bool')?, string?][] }[] = [
  { title: 'General', fields: [['tagline', 'Tagline'], ['foundedYear', 'Founded (year)'], ['footerText', 'Footer text']] },
  { title: 'Home page', fields: [['heroTitle', 'Hero title'], ['heroSubtitle', 'Hero subtitle', 'textarea'], ['announcement', 'Announcement bar', 'text', 'Shown at the top of every page – leave empty to hide'], ['admissionsOpen', 'Admissions open (show Enroll buttons and form)', 'bool']] },
  { title: 'About page', fields: [['aboutTitle', 'About title'], ['aboutText', 'About text', 'textarea'], ['mission', 'Mission', 'textarea'], ['vision', 'Vision', 'textarea']] },
  { title: 'Contact', fields: [['phone', 'Phone'], ['whatsapp', 'WhatsApp number'], ['email', 'Email'], ['hours', 'Class hours'], ['address', 'Address'], ['mapUrl', 'Google Maps embed URL', 'text', 'Google Maps → Share → Embed a map → copy the src="https://www.google.com/maps/embed?…" link']] },
  { title: 'Social media', fields: [['facebook', 'Facebook URL'], ['instagram', 'Instagram URL'], ['youtube', 'YouTube URL']] },
];
const COLORS: [keyof typeof DEFAULT_THEME, string, string][] = [
  ['primaryColor', 'Main colour', 'Buttons, header, sidebar, hero banner'],
  ['accentColor', 'Accent colour', 'Logo tile, highlight buttons, announcement bar – a light colour works best'],
  ['secondaryColor', 'Secondary colour', 'Small labels and the dark squares of the chessboard'],
];
const HEX = /^#[0-9a-fA-F]{6}$/;

function ColorField({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <Field label={label} hint={hint} full>
      <div className="swatch-row">
        <input type="color" value={HEX.test(value) ? value : '#000000'} onChange={e => onChange(e.target.value.toUpperCase())} aria-label={`${label} picker`} />
        <input type="text" value={text} maxLength={7} aria-label={`${label} hex code`}
          onChange={e => { const v = e.target.value.trim(); setText(v); if (HEX.test(v)) onChange(v.toUpperCase()); }} />
      </div>
    </Field>
  );
}

/** Admin → Site settings: branding (name, logo, colours) + all website texts */
export function SettingsPage() {
  const settings = useApi(cms.settings);
  const site = useSiteState();
  const [f, setF] = useState<Settings>({});
  useEffect(() => { if (settings.data) setF(settings.data); }, [settings.data]);
  const { busy, run } = useAction();
  const dirty = !!settings.data && Object.keys(f).some(k => f[k] !== settings.data![k]);
  const set = (k: string, v: string) => setF(x => ({ ...x, [k]: v }));

  // live preview: recolour the whole app while editing; put the saved theme back when leaving without saving
  const saved = site.info.settings;
  useEffect(() => { if (settings.data) applyTheme(f); }, [f.primaryColor, f.accentColor, f.secondaryColor]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => applyTheme(saved), [saved]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await run(() => cms.saveSettings(f), 'Settings saved – the new look is live');
    if (r) { settings.setData(r); await site.reload(); }
  };
  const lowContrast = HEX.test(f.primaryColor ?? '') && contrastWithWhite(f.primaryColor!) < 4.5;

  return (
    <form onSubmit={submit} style={{ display: 'contents' }}>
      <div className="page-head">
        <div><h2>Site settings</h2><p>Name, logo, colours and texts – used by the public website, this admin panel and PDF reports.</p></div>
        <div className="toolbar">
          <a className="btn" href="/" target="_blank" rel="noreferrer"><Icon name="external" />View site</a>
          {dirty && <button type="button" className="btn btn-ghost" onClick={() => settings.data && setF(settings.data)}>Discard changes</button>}
          <button className="btn btn-primary" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </div>
      <Async state={settings}>
        {() => (
          <>
            <Card title="Logo, name & colours" actions={<Badge tone="green">Live preview</Badge>}>
              <div className="grid grid-2" style={{ gap: 28 }}>
                <div className="form-grid">
                  <Field label="Academy name *" full hint="Website header & footer, admin panel, login page and PDF reports">
                    <input value={f.academyName ?? ''} onChange={e => set('academyName', e.target.value)} required maxLength={80} />
                  </Field>
                  <ImageInput label="Logo" value={f.logo || null} onChange={u => set('logo', u ?? '')} />
                  <p className="field-hint field full" style={{ marginTop: -8 }}>A square PNG or JPG works best. It is also used as the browser-tab icon and on PDF reports. Leave empty to use the chess knight.</p>
                  {COLORS.map(([k, label, hint]) => <ColorField key={k} label={label} hint={hint} value={f[k] || DEFAULT_THEME[k]} onChange={v => set(k, v)} />)}
                  {lowContrast && <div className="form-error field full">This main colour is quite light – white text on buttons may be hard to read. A darker shade is recommended.</div>}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <span className="field-label">Ready-made themes</span>
                    <div className="presets" style={{ marginTop: 8 }}>
                      {PRESETS.map(p => (
                        <button type="button" key={p.name} className="preset"
                          onClick={() => setF(x => ({ ...x, primaryColor: p.primaryColor, accentColor: p.accentColor, secondaryColor: p.secondaryColor }))}>
                          <span className="dots"><i style={{ background: p.primaryColor }} /><i style={{ background: p.accentColor }} /><i style={{ background: p.secondaryColor }} /></span>{p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="field-label">Preview</span>
                    <div className="theme-preview" style={{ marginTop: 8 }}>
                      <div className="tp-bar"><BrandMark logo={f.logo} size={30} />{f.academyName || 'Academy name'}</div>
                      <div className="tp-hero"><small>{f.tagline || 'Tagline'}</small><div style={{ fontFamily: 'var(--display)', fontSize: 20, marginTop: 4 }}>{f.heroTitle || 'Hero title'}</div></div>
                      <div className="tp-body">
                        <span className="btn btn-sm btn-primary">Enroll</span>
                        <span className="btn btn-sm btn-accent">Free trial</span>
                        <Badge tone="brown">Results</Badge><Badge tone="green">Active</Badge>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
            <div className="grid grid-2">
              {GROUPS.map(g => (
                <Card key={g.title} title={g.title}>
                  <div className="form-grid">
                    {g.fields.map(([k, label, type = 'text', hint]) => type === 'bool'
                      ? <label key={k} className="check field full"><input type="checkbox" checked={f[k] !== 'false'} onChange={e => set(k, e.target.checked ? 'true' : 'false')} />{label}</label>
                      : <Field key={k} label={label} hint={hint} full>{type === 'textarea'
                        ? <textarea value={f[k] ?? ''} onChange={e => set(k, e.target.value)} rows={k === 'aboutText' ? 7 : 3} />
                        : <input value={f[k] ?? ''} onChange={e => set(k, e.target.value)} />}</Field>)}
                  </div>
                </Card>
              ))}
            </div>
          </>
        )}
      </Async>
    </form>
  );
}
