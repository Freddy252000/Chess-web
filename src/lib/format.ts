export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => toISO(new Date());
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export const shiftMonth = (key: string, delta: number) => {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + delta, 1));
};
export const monthTitle = (key: string) => { const [y, m] = key.split('-').map(Number); return `${FULL[m - 1]} ${y}`; };

export const fmtDate = (iso?: string) => {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : iso ?? '';
};
export const fmtTime = (t?: string) => {
  const m = t?.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return t || 'TBD';
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`;
};
export const timeAgo = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  const d = Math.floor(s / 86400);
  return d < 7 ? `${d}d ago` : fmtDate(iso.slice(0, 10));
};
export const signed = (n: number) => `${n >= 0 ? '+' : ''}${n}`;
/** "Batch B, C" -> ["Batch B", "Batch C"] */
export const batchesOf = (batch?: string) => (batch?.match(/\b[A-Z]\b/g) ?? []).map(l => `Batch ${l}`);
export const BATCHES = ['Batch A', 'Batch B', 'Batch C', 'Batch D'];
export const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
export const levelOf = (score: number) => (score >= 80 ? 'Advanced' : score >= 65 ? 'Intermediate' : 'Beginner');

/** download rows as a CSV file */
export function downloadCsv(filename: string, rows: (string | number | undefined | null)[][]) {
  const esc = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob(['﻿' + rows.map(r => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
