/**
 * PDF reports (jsPDF + autotable). This module is loaded on demand – only when someone clicks a "PDF" button.
 *   academyReportPdf(month, settings)          → whole-academy monthly report
 *   studentReportsPdf(ids, month, settings)    → one page per student (one or many students in one file)
 */
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import * as api from './api';
import { fmtDate, monthTitle } from './format';
import { DEFAULT_THEME } from './theme';
import type { Settings } from './types';

type RGB = [number, number, number];
const rgb = (hex?: string, fallback = DEFAULT_THEME.primaryColor): RGB => {
  const h = hex && /^#[0-9a-f]{6}$/i.test(hex) ? hex : fallback;
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (c: RGB, w: number): RGB => c.map(v => Math.round(v + (255 - v) * w)) as RGB; // lighten towards white
const TEXT: RGB = [26, 26, 46], MUTED: RGB = [120, 132, 150], LINE: RGB = [226, 232, 240];
const OK: RGB = [34, 197, 94], WARN: RGB = [245, 158, 11], BAD: RGB = [239, 68, 68];
const scoreColor = (v: number): RGB => (v >= 80 ? OK : v >= 60 ? WARN : BAD);

/** the built-in PDF fonts only know Latin-1 – drop anything else (emoji, arrows, ₹ …) */
const t = (s: unknown) => String(s ?? '').replace(/₹/g, 'Rs.').replace(/[^\x20-\x7E -ÿ–—‘’“”•…]/g, '').trim();
const signed = (n: number) => `${n >= 0 ? '+' : ''}${n}`;
const W = 210, M = 14; // A4 width, margin (mm)

/** any image URL → PNG data URL (jsPDF can't read WebP/SVG directly) */
async function loadLogo(url?: string): Promise<string | null> {
  const src = api.imgUrl(url);
  if (!src) return null;
  try {
    const blob = await (await fetch(src)).blob();
    const bmp = await createImageBitmap(blob);
    const size = 256, scale = Math.min(size / bmp.width, size / bmp.height);
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } catch { return null; }
}

interface Ctx { doc: jsPDF; s: Settings; primary: RGB; accent: RGB; logo: string | null }

async function start(s: Settings): Promise<Ctx> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setProperties({ title: `${t(s.academyName)} report`, creator: t(s.academyName) });
  return { doc, s, primary: rgb(s.primaryColor), accent: rgb(s.accentColor, DEFAULT_THEME.accentColor), logo: await loadLogo(s.logo) };
}

/** coloured band with logo, academy name, title; returns the y below it */
function header(c: Ctx, title: string, subtitle: string) {
  const { doc, primary, accent } = c;
  doc.setFillColor(...primary); doc.rect(0, 0, W, 32, 'F');
  doc.setFillColor(...accent); doc.rect(0, 32, W, 1.4, 'F');
  let x = M;
  if (c.logo) {
    doc.setFillColor(255, 255, 255); doc.roundedRect(M, 6, 20, 20, 3, 3, 'F');
    doc.addImage(c.logo, 'PNG', M + 1.5, 7.5, 17, 17);
    x = M + 25;
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(t(c.s.academyName), x, 14);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...mix(accent, 0)); doc.text(t(c.s.tagline), x, 19.5);
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
  doc.text(t(title), W - M, 14, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(t(subtitle), W - M, 19.5, { align: 'right' });
  const contact = [c.s.phone, c.s.email].filter(Boolean).map(t).join('   ');
  if (contact) { doc.setFontSize(8); doc.text(contact, W - M, 25, { align: 'right' }); }
  return 42;
}

function footers(c: Ctx) {
  const { doc } = c;
  const n = doc.getNumberOfPages();
  const stamp = `Generated ${new Date().toLocaleString()}`;
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LINE); doc.line(M, 284, W - M, 284);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTED);
    doc.text(`${t(c.s.academyName)}${c.s.address ? ` · ${t(c.s.address)}` : ''}`, M, 289);
    doc.text(`${stamp}   ·   Page ${i} of ${n}`, W - M, 289, { align: 'right' });
  }
}

function sectionTitle(c: Ctx, y: number, text: string) {
  const { doc } = c;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...c.primary);
  doc.text(t(text), M, y);
  doc.setDrawColor(...mix(c.primary, 0.75)); doc.setLineWidth(0.3); doc.line(M, y + 1.8, W - M, y + 1.8);
  return y + 7;
}

/** row of KPI boxes */
function stats(c: Ctx, y: number, items: { label: string; value: string; sub?: string; color?: RGB }[]) {
  const { doc } = c;
  const gap = 4, w = (W - 2 * M - gap * (items.length - 1)) / items.length, h = 21;
  items.forEach((it, i) => {
    const x = M + i * (w + gap);
    doc.setFillColor(...mix(c.primary, 0.93)); doc.setDrawColor(...mix(c.primary, 0.8));
    doc.roundedRect(x, y, w, h, 2.5, 2.5, 'FD');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUTED); doc.text(t(it.label).toUpperCase(), x + 4, y + 6);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(...(it.color ?? TEXT)); doc.text(t(it.value), x + 4, y + 14);
    if (it.sub) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...MUTED); doc.text(t(it.sub), x + 4, y + 18.5, { maxWidth: w - 6 }); }
  });
  return y + h + 7;
}

/** simple vertical bar chart (values 0..max) */
function bars(c: Ctx, x: number, y: number, w: number, h: number, labels: string[], values: number[], max = 100, color = c.primary) {
  const { doc } = c;
  doc.setDrawColor(...LINE); doc.setLineWidth(0.2);
  for (const g of [0, 0.5, 1]) doc.line(x, y + h - g * h, x + w, y + h - g * h);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(...MUTED);
  doc.text(String(max), x - 1, y + 2, { align: 'right' }); doc.text('0', x - 1, y + h, { align: 'right' });
  const slot = w / values.length, bw = Math.min(8, slot * 0.6);
  values.forEach((v, i) => {
    const bh = Math.max(0.3, (Math.min(v, max) / max) * h), cx = x + slot * i + slot / 2;
    doc.setFillColor(...(i === values.length - 1 ? color : mix(color, 0.45)));
    doc.rect(cx - bw / 2, y + h - bh, bw, bh, 'F');
    doc.setTextColor(...MUTED); doc.text(t(labels[i]), cx, y + h + 4, { align: 'center' });
    if (v) { doc.setTextColor(...TEXT); doc.text(String(v), cx, y + h - bh - 1.2, { align: 'center' }); }
  });
}

function line(c: Ctx, x: number, y: number, w: number, h: number, labels: string[], values: number[], max = 100) {
  const { doc } = c;
  doc.setDrawColor(...LINE); doc.setLineWidth(0.2);
  for (const g of [0, 0.5, 1]) doc.line(x, y + h - g * h, x + w, y + h - g * h);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(...MUTED);
  doc.text(String(max), x - 1, y + 2, { align: 'right' }); doc.text('0', x - 1, y + h, { align: 'right' });
  const n = values.length, px = (i: number) => x + (n === 1 ? w / 2 : (i * w) / (n - 1)), py = (v: number) => y + h - (Math.min(v, max) / max) * h;
  doc.setDrawColor(...c.primary); doc.setLineWidth(0.7);
  for (let i = 1; i < n; i++) doc.line(px(i - 1), py(values[i - 1]), px(i), py(values[i]));
  values.forEach((v, i) => {
    doc.setFillColor(255, 255, 255); doc.circle(px(i), py(v), 0.9, 'FD');
    doc.setTextColor(...MUTED); doc.text(t(labels[i]), px(i), y + h + 4, { align: 'center' });
  });
}

const tableTheme = (c: Ctx) => ({
  theme: 'grid' as const,
  styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2, textColor: TEXT, lineColor: LINE, lineWidth: 0.2 },
  headStyles: { fillColor: c.primary, textColor: [255, 255, 255] as RGB, fontStyle: 'bold' as const },
  alternateRowStyles: { fillColor: mix(c.primary, 0.96) },
  margin: { left: M, right: M, bottom: 18, top: 42 }, // top: continuation pages start below the header band
});
const afterTable = (doc: jsPDF) => ((doc as any).lastAutoTable?.finalY ?? 0) + 8;
const ensure = (c: Ctx, y: number, need: number, title: string, sub: string) => {
  if (y + need <= 278) return y;
  c.doc.addPage();
  return header(c, title, sub);
};
const ratingsText = (p: { ratingStd?: number; ratingRpd?: number; ratingBlz?: number }) =>
  [p.ratingStd && `STD ${p.ratingStd}`, p.ratingRpd && `RPD ${p.ratingRpd}`, p.ratingBlz && `BLZ ${p.ratingBlz}`].filter(Boolean).join(' · ') || '—';
const fileName = (s: Settings, rest: string) => `${t(s.academyName).replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'academy'}-${rest}.pdf`;

/* ═════════ academy monthly report ═════════ */
export async function academyReportPdf(month: string, s: Settings) {
  const [rep, students] = await Promise.all([api.getReportSummary(month), api.getStudents()]);
  const c = await start(s);
  const { doc } = c;
  const title = 'Academy Monthly Report', sub = monthTitle(month);
  let y = header(c, title, sub);

  y = stats(c, y, [
    { label: 'Classes held', value: String(rep.monthly.totalClasses), sub: `${rep.attendance.avgPresentPerDay} present per day` },
    { label: 'Students enrolled', value: String(rep.monthly.enrolled) },
    { label: 'Avg attendance', value: `${rep.monthly.avgAttendance}%`, color: scoreColor(rep.monthly.avgAttendance) },
    { label: 'Avg performance', value: String(rep.monthly.avgPerformance), sub: `${signed(rep.performance.delta)} vs previous month`, color: scoreColor(rep.monthly.avgPerformance) },
  ]);
  y = stats(c, y, [
    { label: 'Assessments done', value: String(rep.monthly.assessments) },
    { label: 'Top performer', value: rep.monthly.topPerformer },
    { label: 'Below 75% attendance', value: String(rep.attendance.perStudent.filter(p => p.percent < 75).length), sub: 'students this month' },
  ]);

  y = sectionTitle(c, y, 'Attendance % by month');
  bars(c, M + 6, y, W - 2 * M - 6, 32, rep.attendance.monthly.labels, rep.attendance.monthly.values);
  y += 44;
  y = sectionTitle(c, y, 'Average assessment score – 12 month trend');
  line(c, M + 6, y, W - 2 * M - 6, 32, rep.performance.trend.labels, rep.performance.trend.values);
  y += 44;

  const byId = new Map(students.map(st => [st.id, st]));
  const rows = [...rep.attendance.perStudent].sort((a, b) => (byId.get(b.id)?.performance ?? 0) - (byId.get(a.id)?.performance ?? 0)).map((p, i) => {
    const st = byId.get(p.id);
    return [i + 1, p.id, t(p.name), t(st?.batch ?? ''), t(st?.level ?? ''), `${p.percent}%`, st?.performance ? String(st.performance) : '—', st ? ratingsText(st) : '—'];
  });
  y = ensure(c, y, 30, title, sub);
  y = sectionTitle(c, y, `Students – ${monthTitle(month)}`);
  autoTable(doc, {
    ...tableTheme(c), startY: y,
    head: [['#', 'ID', 'Student', 'Batch', 'Level', 'Attendance', 'Score', 'FIDE ratings']],
    body: rows,
    columnStyles: { 0: { cellWidth: 8, halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right', fontStyle: 'bold' } },
    didParseCell: d => {
      if (d.section !== 'body') return;
      if (d.column.index === 5) d.cell.styles.textColor = scoreColor(parseInt(String(d.cell.raw)) || 0);
    },
    didDrawPage: d => { if (d.pageNumber > 1) header(c, title, sub); },
  });

  footers(c);
  doc.save(fileName(s, `academy-report-${month}`));
}

/* ═════════ student monthly report(s) ═════════ */
async function studentPage(c: Ctx, id: string, month: string) {
  const { doc } = c;
  const [st, rep, perf] = await Promise.all([api.getStudent(id), api.getStudentReport(id, month), api.getStudentPerformance(id)]);
  const title = 'Student Progress Report', sub = monthTitle(month);
  let y = header(c, title, sub);

  // name block
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(...TEXT); doc.text(t(st.name), M, y + 2);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...MUTED);
  doc.text(t(`${st.id}  ·  ${st.batch}  ·  ${st.level}  ·  ${st.age} years  ·  joined ${st.joined}`), M, y + 8);
  y += 14;

  autoTable(doc, {
    ...tableTheme(c), startY: y, theme: 'plain',
    styles: { ...tableTheme(c).styles, lineWidth: 0, cellPadding: 1.4 },
    body: [
      ['Parent / guardian', t(st.parent || '—'), 'FIDE ID', t(st.fideId || '—')],
      ['Parent phone', t(st.parentPhone || '—'), 'Standard rating', st.ratingStd ? String(st.ratingStd) : '—'],
      ['Email', t(st.email || '—'), 'Rapid rating', st.ratingRpd ? String(st.ratingRpd) : '—'],
      ['Status', t(st.status), 'Blitz rating', st.ratingBlz ? String(st.ratingBlz) : '—'],
    ],
    columnStyles: { 0: { textColor: MUTED, cellWidth: 34 }, 1: { cellWidth: 58 }, 2: { textColor: MUTED, cellWidth: 34 }, 3: { fontStyle: 'bold' } },
  });
  y = afterTable(doc);

  y = sectionTitle(c, y, `This month – ${monthTitle(month)}`);
  y = stats(c, y, [
    { label: 'Attendance', value: `${rep.percent}%`, sub: `${rep.present} of ${rep.totalClasses} classes`, color: rep.totalClasses ? scoreColor(rep.percent) : TEXT },
    { label: 'Absent', value: String(rep.absent), sub: 'classes missed' },
    { label: 'Assessment score', value: String(rep.performance.score), sub: rep.performance.previous !== null ? `${signed(rep.performance.improvement)} vs previous (${rep.performance.previous})` : 'first assessment', color: scoreColor(rep.performance.score) },
    { label: 'Level', value: rep.performance.level },
  ]);

  // skills (left half) + score history chart (right half) – side by side so one student fits on one page
  y = sectionTitle(c, y, 'Skills (latest assessment)  &  score history');
  const half = (W - 2 * M - 8) / 2, rightX = M + half + 8;
  const skills: [string, number][] = [['Tactics', perf.skills.tactics], ['Openings', perf.skills.openings], ['Endgame', perf.skills.endgame], ['Analysis', perf.skills.analysis], ['Tournament', perf.skills.tournament]];
  let sy = y;
  for (const [label, v] of skills) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...TEXT); doc.text(label, M, sy + 3);
    const bx = M + 22, bw = half - 32;
    doc.setFillColor(...LINE); doc.roundedRect(bx, sy, bw, 3.6, 1.8, 1.8, 'F');
    doc.setFillColor(...c.primary); doc.roundedRect(bx, sy, Math.max(2, (bw * Math.min(100, v)) / 100), 3.6, 1.8, 1.8, 'F');
    doc.setFont('helvetica', 'bold'); doc.text(String(v), M + half, sy + 3, { align: 'right' });
    sy += 6.6;
  }
  if (perf.history.length) {
    line(c, rightX + 6, y, half - 6, 26, perf.history.map(h => fmtDate(h.date).split(' ')[1] ?? ''), perf.history.map(h => h.score));
  }
  y = Math.max(sy, y + 32) + 5;
  if (rep.history.length) {
    y = ensure(c, y, 30, title, sub);
    autoTable(doc, {
      ...tableTheme(c), startY: y,
      didDrawPage: d => { if (d.pageNumber > 1) header(c, title, sub); },
      head: [['Assessment date', 'Score', 'Change', 'Level']],
      body: rep.history.map(h => [fmtDate(h.date), String(h.score), h.delta === null ? '—' : signed(h.delta), h.level]),
      columnStyles: { 1: { halign: 'right', fontStyle: 'bold' }, 2: { halign: 'right' } },
      didParseCell: d => { if (d.section === 'body' && d.column.index === 2) { const v = parseInt(String(d.cell.raw)); if (!isNaN(v)) d.cell.styles.textColor = v >= 0 ? OK : BAD; } },
    });
    y = afterTable(doc);
  }

  // coach comments
  if (perf.comments.length) {
    y = ensure(c, y, 24, title, sub);
    y = sectionTitle(c, y, 'Coach comments');
    for (const cm of perf.comments) {
      const lines = doc.splitTextToSize(t(`"${cm.text}"`), W - 2 * M - 6);
      y = ensure(c, y, lines.length * 4.6 + 8, title, sub);
      doc.setFillColor(...c.primary); doc.rect(M, y - 3.5, 1, lines.length * 4.6 + 4, 'F');
      doc.setFont('helvetica', 'italic'); doc.setFontSize(9.5); doc.setTextColor(...TEXT); doc.text(lines, M + 4, y);
      y += lines.length * 4.6;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTED); doc.text(t(`- ${cm.coach}, ${fmtDate(cm.date)}`), M + 4, y + 0.5);
      y += 8;
    }
  }

  // signature line
  if (y < 262) {
    doc.setDrawColor(...LINE); doc.setLineWidth(0.3);
    doc.line(M, 274, M + 60, 274); doc.line(W - M - 60, 274, W - M, 274);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTED);
    doc.text('Coach signature', M, 278.5); doc.text('Parent signature', W - M - 60, 278.5);
  }
  return st;
}

/** one page (or more) per student, all in one file. `onProgress(done, total)` for long batches. */
export async function studentReportsPdf(ids: string[], month: string, s: Settings, onProgress?: (done: number, total: number) => void) {
  if (!ids.length) return;
  const c = await start(s);
  let first: Awaited<ReturnType<typeof studentPage>> | undefined;
  for (let i = 0; i < ids.length; i++) {
    if (i) c.doc.addPage();
    const st = await studentPage(c, ids[i], month);
    first ??= st;
    onProgress?.(i + 1, ids.length);
  }
  footers(c);
  const who = ids.length === 1 && first ? `${first.id}-${t(first.name).replace(/\s+/g, '-')}` : `students-${ids.length}`;
  c.doc.save(fileName(s, `${who}-${month}`));
}
