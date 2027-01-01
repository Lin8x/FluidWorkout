import { unzip, strFromU8 } from 'fflate';
import type { Program, PDay, PItem } from './types';
import { NAME_HINTS } from '../data/patterns';
import { LB, uid } from './util';

/** Read a workout spreadsheet (.xlsx, from Excel or Google Sheets), including the pictures placed next to each exercise. */
const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml');
const all = (n: Document | Element, tag: string) => [...n.getElementsByTagNameNS('*', tag)];
const colOf = (ref: string) => [...ref.replace(/\d/g, '')].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
export type Grid = (string | number)[][];
export interface Sheet { name: string; rows: Grid; pics: Map<number, { col: number; path: string }[]> }
export async function readWorkbook(buf: ArrayBuffer): Promise<{ sheets: Sheet[]; file: (p: string) => Uint8Array | undefined }> {
  const z = await new Promise<Record<string, Uint8Array>>((ok, no) => unzip(new Uint8Array(buf), (e, d) => (e ? no(new Error('That file is not an .xlsx spreadsheet.')) : ok(d))));
  const txt = (p: string) => (z[p] ? strFromU8(z[p]) : ''); const rels = (p: string) => { const m = p.match(/^(.*\/)?([^/]+)$/)!; const dir = m[1] ?? ''; const r = new Map<string, string>(); const t = txt(`${dir}_rels/${m[2]}.rels`); if (t) for (const x of all(xml(t), 'Relationship')) { const g = x.getAttribute('Target')!; r.set(x.getAttribute('Id')!, g.startsWith('/') ? g.slice(1) : new URL(g, 'http://x/' + dir).pathname.slice(1)); } return r; };
  if (!z['xl/workbook.xml']) throw new Error('That file is not an .xlsx spreadsheet.');
  const ss = txt('xl/sharedStrings.xml') ? all(xml(txt('xl/sharedStrings.xml')), 'si').map((s) => all(s, 't').map((t) => t.textContent).join('')) : [];
  const wr = rels('xl/workbook.xml'), sheets: Sheet[] = [];
  for (const s of all(xml(txt('xl/workbook.xml')), 'sheet')) {
    const id = [...s.attributes].find((a) => a.localName === 'id' && a.name !== 'sheetId')?.value, path = id && wr.get(id); if (!path || !z[path]) continue;
    const d = xml(txt(path)), rows: Grid = [];
    for (const r of all(d, 'row')) { const i = Number(r.getAttribute('r')) - 1; if (i > 400) break; const row: (string | number)[] = (rows[i] = []); for (const c of all(r, 'c')) { const t = c.getAttribute('t'), v = all(c, 'v')[0]?.textContent ?? ''; row[colOf(c.getAttribute('r')!)] = t === 's' ? ss[+v] ?? '' : t === 'inlineStr' ? all(c, 't').map((x) => x.textContent).join('') : t === 'str' || t === 'e' ? v : v === '' ? '' : Number(v); } }
    const pics: Sheet['pics'] = new Map(), dr = all(d, 'drawing')[0], did = dr && [...dr.attributes].find((a) => a.localName === 'id')?.value, dp = did && rels(path).get(did);
    if (dp && z[dp]) { const rr = rels(dp); for (const a of [...all(xml(txt(dp)), 'oneCellAnchor'), ...all(xml(txt(dp)), 'twoCellAnchor')]) { const f = all(a, 'from')[0], b = all(a, 'blip')[0]; if (!f || !b) continue; const row = Number(all(f, 'row')[0].textContent), col = Number(all(f, 'col')[0].textContent), e = [...b.attributes].find((x) => x.localName === 'embed')?.value, p = e && rr.get(e); if (p) pics.set(row, [...(pics.get(row) ?? []), { col, path: p }]); } }
    sheets.push({ name: s.getAttribute('name') ?? 'Sheet', rows, pics });
  }
  return { sheets, file: (p) => z[p] };
}
export const matchName = (n: string) => NAME_HINTS.find(([r]) => r.test(n))?.[1];
const str = (v: unknown) => String(v ?? '').trim();
export interface Parsed { program: string; day: PDay; pics: Map<number, string>; skipped: number }
/** Find the exercise table on a sheet. Repeated copies lower down or to the right are left out and counted. */
export function parseSheet(sh: Sheet, us = true): Parsed | null {
  const R = sh.rows, h = R.findIndex((r) => r?.some((c) => /^(exercise|movement|lift)s?$/i.test(str(c)))); if (h < 0) return null;
  const head = Array.from(R[h], str), x0 = head.findIndex((c) => /^(exercise|movement|lift)s?$/i.test(c)), again = head.findIndex((c, i) => i > x0 && /^(exercise|movement|lift)s?$/i.test(c)), x1 = again < 0 ? head.length : again;
  const find = (...rs: RegExp[]) => { for (const r of rs) { const i = head.findIndex((c, k) => k > x0 && k < x1 && r.test(c)); if (i >= 0) return i; } return -1; };
  const C = { target: find(/muscle|target/i), scheme: find(/sets?\s*[x×&/]\s*reps?/i), sets: find(/^sets?$/i), reps: find(/^reps?$/i), pct: find(/%/), max: find(/your max|1\s?rm|base weight|^max/i), work: find(/working/i, /^(weight|load)/i), rest: find(/rest/i), note: find(/note/i) };
  const items: PItem[] = [], pics = new Map<number, string>(); let section: PItem['section'] = 'main', gap = 0, i = h + 1, skipped = 0;
  const num = (r: (string | number)[], c: number) => { const v = c < 0 ? NaN : Number(str(r[c]).replace(/[^\d.-]/g, '') || NaN); return Number.isFinite(v) && v > 0 ? v : 0; };
  for (; i < R.length; i++) {
    const r = R[i] ?? [], name = str(r[x0]); if (!name) { if (++gap > 3) break; continue; } gap = 0;
    const rest = r.slice(x0 + 1, x1).filter((c) => str(c) !== '');
    if (/^(exercise|movement|lift)s?$/i.test(name) || (!rest.length && R.slice(0, h).some((t) => t && str(t[x0]) === name))) break; // a second copy of the table starts here
    if (!rest.length) { section = /warm|mobil/i.test(name) ? 'warm' : /option|finish|extra|bonus/i.test(name) ? 'extra' : 'main'; continue; }
    const sc = C.scheme >= 0 ? str(r[C.scheme]) : `${str(r[C.sets])} x ${str(r[C.reps])}`, m = sc.match(/(\d+)\s*[x×]\s*(.+)/i);
    const w = num(r, C.work), mx = num(r, C.max), pc = num(r, C.pct), rs = str(r[C.rest]).match(/(\d+)\s*(m|s)?/i), k = us ? LB : 1;
    const cardio = /cardio/i.test(str(r[C.target])) || (!m && /min/i.test(sc));
    const it: PItem = { name, exId: matchName(name), sets: m ? +m[1] : 1, reps: m ? m[2].trim() : sc.replace(/^\(|\)$/g, ''), rest: rs ? +rs[1] * (rs[2]?.toLowerCase() === 'm' ? 60 : 1) : 60, kg: w / k, section: cardio ? 'cardio' : section, target: str(r[C.target]) || undefined, ...(mx ? { maxKg: mx / k } : {}), ...(pc ? { pct: pc } : {}), ...(C.note >= 0 && str(r[C.note]) ? { note: str(r[C.note]) } : {}), ...(/assist/i.test(name) ? { assist: true } : {}) };
    const p = sh.pics.get(i)?.filter((q) => q.col >= x0 && q.col < Math.max(x1, x0 + 1)).sort((a, b) => b.col - a.col)[0]; if (p) pics.set(items.length, p.path);
    items.push(it);
  }
  if (!items.length) return null;
  for (let j = i; j < R.length; j++) if (R[j]?.some((c) => /^(exercise|movement|lift)s?$/i.test(str(c)))) skipped++;
  const title = R.slice(0, h).map((r) => str(r?.[x0])).find(Boolean) ?? sh.name, [a, b] = title.includes(':') ? [title.slice(0, title.indexOf(':')), title.slice(title.indexOf(':') + 1)] : ['', title];
  return { program: a.trim(), day: { id: uid(), name: b.trim().replace(/^Day\s*\w+\s*[-:]\s*/i, (m) => m.replace(/\s*[-:]\s*$/, ': ')), items }, pics, skipped };
}
export interface Imported { programs: Program[]; pics: { program: number; day: number; item: number; path: string }[]; file: (p: string) => Uint8Array | undefined; skipped: number; tabs: number }
export async function importWorkbook(buf: ArrayBuffer, fileName: string, us = true): Promise<Imported> {
  const wb = await readWorkbook(buf), programs: Program[] = [], pics: Imported['pics'] = []; let skipped = 0, tabs = 0;
  for (const sh of wb.sheets) {
    const p = parseSheet(sh, us); if (!p) continue; tabs++; skipped += p.skipped;
    const name = p.program || fileName.replace(/\.xlsx$/i, '').replace(/[_-]+/g, ' '); let pi = programs.findIndex((x) => x.name === name);
    if (pi < 0) { pi = programs.length; programs.push({ id: uid(), name, days: [], next: 0, about: 'From your spreadsheet' }); }
    programs[pi].days.push(p.day); p.pics.forEach((path, item) => pics.push({ program: pi, day: programs[pi].days.length - 1, item, path }));
  }
  if (!tabs) throw new Error('No exercise table found. The sheet needs a column headed "Exercise".');
  return { programs, pics, file: wb.file, skipped, tabs };
}
export const sheetId = (u: string) => u.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/)?.[1];
