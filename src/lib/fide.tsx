import { Field } from './ui';
import type { Fide } from './types';

/** FIDE ID + Standard / Rapid / Blitz ratings – all optional */
export const RATINGS: [keyof Fide, string, string][] = [
  ['ratingStd', 'STD', 'Standard'],
  ['ratingRpd', 'RPD', 'Rapid'],
  ['ratingBlz', 'BLZ', 'Blitz'],
];
export const fideUrl = (id: string) => `https://ratings.fide.com/profile/${id}`;
export const hasFide = (p: Fide) => !!(p.fideId || p.ratingStd || p.ratingRpd || p.ratingBlz);

/* ───────── form helpers ───────── */
export type FideForm = { fideId: string; ratingStd: string; ratingRpd: string; ratingBlz: string };
export const fideForm = (p?: Fide): FideForm => ({
  fideId: p?.fideId ?? '', ratingStd: p?.ratingStd?.toString() ?? '', ratingRpd: p?.ratingRpd?.toString() ?? '', ratingBlz: p?.ratingBlz?.toString() ?? '',
});
/** form strings → API body ('' / null clears a value) */
export const fideBody = (f: FideForm) => ({
  fideId: f.fideId.trim() || null,
  ratingStd: f.ratingStd === '' ? null : Number(f.ratingStd),
  ratingRpd: f.ratingRpd === '' ? null : Number(f.ratingRpd),
  ratingBlz: f.ratingBlz === '' ? null : Number(f.ratingBlz),
});

export function FideInputs({ value, onChange }: { value: FideForm; onChange: (v: FideForm) => void }) {
  const set = (k: keyof FideForm) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value });
  return (
    <>
      <div className="field full" style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginTop: 4 }}>
        <span className="field-label">FIDE profile <span className="muted">(optional)</span></span>
      </div>
      <Field label="FIDE ID" hint="Digits only, from ratings.fide.com">
        <input value={value.fideId} onChange={set('fideId')} inputMode="numeric" pattern="\d{4,10}" title="4–10 digits" placeholder="e.g. 46616543" />
      </Field>
      <div className="form-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
        {RATINGS.map(([k, short, long]) => (
          <Field key={k} label={`${short} rating`} hint={long}>
            <input type="number" min={0} max={3500} value={value[k as keyof FideForm]} onChange={set(k as keyof FideForm)} placeholder="—" />
          </Field>
        ))}
      </div>
    </>
  );
}

/* ───────── display ───────── */
/** compact STD / RPD / BLZ chips; renders nothing when there are no ratings */
export function Ratings({ p, empty }: { p: Fide; empty?: string }) {
  const items = RATINGS.filter(([k]) => p[k]);
  if (!items.length) return empty ? <span className="muted">{empty}</span> : null;
  return (
    <span className="ratings">
      {items.map(([k, short, long]) => <span key={k} className="fide-chip" title={`${long} rating`}><span>{short}</span><b>{p[k]}</b></span>)}
    </span>
  );
}

/** definition-list rows for a profile card */
export function FideRows({ p }: { p: Fide }) {
  return (
    <>
      <dt>FIDE ID</dt>
      <dd>{p.fideId ? <a href={fideUrl(p.fideId)} target="_blank" rel="noreferrer">{p.fideId} ↗</a> : '—'}</dd>
      {RATINGS.map(([k, , long]) => <FideRow key={k} label={`${long} rating`} value={p[k] as number | undefined} />)}
    </>
  );
}
const FideRow = ({ label, value }: { label: string; value?: number }) => <><dt>{label}</dt><dd>{value ?? '—'}</dd></>;
