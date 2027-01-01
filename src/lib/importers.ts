import { Unzip, UnzipInflate } from 'fflate';
import { S, set, logWeight } from './store';
import { addNights, nightsFrom } from './health';
import { dayOf, uid, LB, addDays } from './util';
import type { Entry, Meal, Night } from './types';

/** Split CSV, honouring quotes. */
export function csv(text: string): string[][] {
  const out: string[][] = []; let row: string[] = [], cell = '', q = false; const sep = (text.split('\n')[0].match(/;/g)?.length ?? 0) > (text.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell.replace(/\r$/, '')); out.push(row); row = []; cell = ''; } else cell += c; }
  if (cell || row.length) { row.push(cell); out.push(row); } return out.filter((r) => r.some((c) => c.trim()));
}
const when = (s: string) => { const t = s.trim(); const iso = t.match(/^(\d{4})-(\d\d?)-(\d\d?)(?:[T ](\d\d?):(\d\d)(?::(\d\d))?)?/); if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3], +(iso[4] ?? 12), +(iso[5] ?? 0), +(iso[6] ?? 0)); const d = new Date(t); return isNaN(+d) ? null : d; };
/** Apple's XML dates look like 2026-05-01 23:10:00 -0400. */
const appleDate = (s: string) => new Date(s.replace(/^(\S+) (\S+) ([+-]\d\d)(\d\d)$/, '$1T$2$3:$4'));
export type Report = { weights: number; nights: number; steps: number; foods: number };

export function appleReader() {
  let rest = ''; const weights = new Map<string, number>(), steps = new Map<string, Map<string, number>>(), sleep: any[] = []; const dec = new TextDecoder(); const cut = addDays(dayOf(), -730);
  const at = (t: string, k: string) => t.match(new RegExp(`\\b${k}="([^"]*)"`))?.[1] ?? '';
  const push = (b: Uint8Array, last = false) => {
    rest += dec.decode(b, { stream: !last }); const end = rest.lastIndexOf('>') + 1; const chunk = rest.slice(0, end); rest = rest.slice(end);
    for (const [t] of chunk.matchAll(/<Record type="HK(?:QuantityTypeIdentifier(?:BodyMass|StepCount)|CategoryTypeIdentifierSleepAnalysis)"[^>]*>/g)) {
      const s = appleDate(at(t, 'startDate')); if (isNaN(+s)) continue; const d = dayOf(s); if (d < cut) continue;
      if (t.includes('BodyMass')) weights.set(d, Number(at(t, 'value')) / (at(t, 'unit') === 'lb' ? LB : 1));
      else if (t.includes('StepCount')) { const src = at(t, 'sourceName'); const m = steps.get(d) ?? new Map(); m.set(src, (m.get(src) ?? 0) + Number(at(t, 'value'))); steps.set(d, m); }
      else { const v = at(t, 'value'); const k = /Deep/.test(v) ? 'deep' : /REM/.test(v) ? 'rem' : /Core/.test(v) ? 'light' : /Awake/.test(v) ? 'awake' : /Asleep/.test(v) ? 'asleep' : ''; if (k) sleep.push({ startDate: s.toISOString(), endDate: appleDate(at(t, 'endDate')).toISOString(), sleepState: k, sourceName: at(t, 'sourceName') }); }
    }
  };
  // Phone and watch both count the same steps, so take the busiest single source for each day.
  return { push, done: () => ({ weights, steps: new Map([...steps].map(([d, m]) => [d, Math.round(Math.max(...m.values()))])), nights: nightsFrom(sleep) }) };
}
async function apple(file: File): Promise<Report> {
  const r = appleReader(), rd = file.stream().getReader();
  if (/\.zip$/i.test(file.name)) { let found = false; const z = new Unzip((f) => { if (/export\.xml$/.test(f.name) && !/cda/.test(f.name)) { found = true; f.ondata = (e, d, last) => { if (e) throw e; r.push(d, last); }; f.start(); } }); z.register(UnzipInflate); for (;;) { const { done, value } = await rd.read(); z.push(value ?? new Uint8Array(), done); if (done) break; } if (!found) throw new Error('That zip has no Apple Health export.xml in it.'); }
  else for (;;) { const { done, value } = await rd.read(); if (value) r.push(value); if (done) break; }
  const d = r.done(); addNights(d.nights); for (const [k, kg] of d.weights) if (!S.value.weights.some((w) => w.day === k && !w.src)) logWeight(k, kg, 'Apple Health export');
  set((s) => ({ steps: { ...Object.fromEntries([...d.steps].map(([k, n]) => [k, { n, src: 'Apple Health export' }])), ...s.steps } }));
  return { weights: d.weights.size, nights: d.nights.length, steps: d.steps.size, foods: 0 };
}
/** Work out what a CSV holds from its headings: weight, sleep, steps or a food diary. */
export function readCsv(text: string, us: boolean) {
  const rows = csv(text.replace(/^\uFEFF/, '')); const hi = rows.findIndex((r) => r.filter((c) => /date|time|start|day/i.test(c)).length && r.length > 1); if (hi < 0) throw new Error('No date column found in that file.');
  const H = rows[hi].map((c) => c.toLowerCase().trim()), f = (...r: RegExp[]) => { for (const x of r) { const i = H.findIndex((h) => x.test(h)); if (i >= 0) return i; } return -1; };
  const c = { date: f(/^date/, /date|day/, /start/), start: f(/went to bed|sleep start|bedtime|start/), end: f(/woke|wake|sleep end|^end|end/), dur: f(/time asleep|duration|hours|asleep/), deep: f(/deep/), rem: f(/\brem\b/), light: f(/light|core/), awake: f(/awake/), weight: f(/weight/), steps: f(/^steps|step count/), kcal: f(/calories|kcal|energy/), meal: f(/meal/), name: f(/food|name|description|item/), p: f(/protein/), c: f(/carbo/, /carbs/), fat: f(/^fat|total fat/), fib: f(/fiber|fibre/), sug: f(/sugar/), na: f(/sodium/), sat: f(/saturated/) };
  const n = (r: string[], i: number) => (i < 0 ? 0 : Number(String(r[i] ?? '').replace(/[^\d.-]/g, '')) || 0), body = rows.slice(hi + 1); const out = { weights: [] as [string, number][], nights: [] as Night[], steps: [] as [string, number][], foods: [] as Entry[] };
  const mins = (r: string[], i: number) => { const v = String(r[i] ?? ''); const hm = v.match(/(\d+)\s*[:h]\s*(\d+)/); if (hm) return +hm[1] * 60 + +hm[2]; const x = Number(v) || 0; return x <= 24 ? x * 60 : x; };
  const mealOf = (v: string): Meal => (/break/i.test(v) ? 'breakfast' : /lunch/i.test(v) ? 'lunch' : /dinner|supper/i.test(v) ? 'dinner' : 'snack'), hour = { breakfast: 8, lunch: 12, dinner: 19, snack: 16 };
  for (const r of body) {
    const d = when(r[c.date] ?? ''); if (!d) continue; const k = dayOf(d);
    if (c.kcal >= 0 && (c.p >= 0 || c.meal >= 0)) { const meal = mealOf(r[c.meal] ?? ''); const t = new Date(d); t.setHours(hour[meal], 0, 0, 0); out.foods.push({ id: uid(), day: k, t: +t, meal, name: r[c.name] && c.name !== c.meal ? r[c.name] : `${meal[0].toUpperCase() + meal.slice(1)} (imported)`, n: { kcal: Math.round(n(r, c.kcal)), p: n(r, c.p), c: n(r, c.c), f: n(r, c.fat), fib: n(r, c.fib), sug: n(r, c.sug), sat: n(r, c.sat), na: n(r, c.na) }, src: 'import' }); }
    else if (c.weight >= 0 && n(r, c.weight) > 0) { const lb = /lb|pound/.test(H[c.weight]) || (us && !/kg/.test(H[c.weight])); out.weights.push([k, n(r, c.weight) / (lb ? LB : 1)]); }
    else if (c.end >= 0 && c.start >= 0 || c.dur >= 0) { const a = c.start >= 0 ? when(r[c.start]) : null, b = c.end >= 0 ? when(r[c.end]) : null; const end = b ?? (a ? new Date(+a + mins(r, c.dur) * 6e4) : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 7)), start = a ?? new Date(+end - mins(r, c.dur) * 6e4); const len = (+end - +start) / 36e5; if (len > 0.5 && len < 20) out.nights.push({ id: 'csv' + +start, start: +start, end: +end, deep: c.deep >= 0 ? mins(r, c.deep) : undefined, rem: c.rem >= 0 ? mins(r, c.rem) : undefined, light: c.light >= 0 ? mins(r, c.light) : undefined, awake: c.awake >= 0 ? mins(r, c.awake) : undefined, src: 'Imported file' }); }
    else if (c.steps >= 0 && n(r, c.steps) > 0) out.steps.push([k, n(r, c.steps)]);
  }
  return out;
}
export async function importFile(file: File): Promise<Report> {
  if (/\.(zip|xml)$/i.test(file.name)) return apple(file);
  const d = readCsv(await file.text(), S.value.profile.units === 'us'); const have = new Set(S.value.log.map((e) => `${e.day}|${e.meal}|${e.name}|${e.n.kcal}`)); const foods = d.foods.filter((e) => !have.has(`${e.day}|${e.meal}|${e.name}|${e.n.kcal}`));
  for (const [k, kg] of d.weights) logWeight(k, kg, 'Imported file'); if (d.nights.length) addNights(d.nights); if (foods.length) set((s) => ({ log: [...s.log, ...foods] })); if (d.steps.length) set((s) => ({ steps: { ...s.steps, ...Object.fromEntries(d.steps.map(([k, n]) => [k, { n, src: 'Imported file' }])) } }));
  return { weights: d.weights.length, nights: d.nights.length, steps: d.steps.length, foods: foods.length };
}

/* ---------- export ---------- */
// A leading = + - @ would run as a formula in a spreadsheet app, so it gets a quote in front.
const q = (v: unknown) => { let s = v == null ? '' : String(v); if (typeof v === 'string' && /^[=+\-@\t]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const table = (h: string[], rows: unknown[][]) => [h, ...rows].map((r) => r.map(q).join(',')).join('\n');
const time = (t: number) => new Date(t).toTimeString().slice(0, 5);
export const exportCsv = {
  food: () => table(['Date', 'Time', 'Meal', 'Food', 'Brand', 'Amount', 'Unit', 'Grams', 'Calories', 'Low estimate', 'High estimate', 'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Fiber (g)', 'Sugar (g)', 'Saturated fat (g)', 'Sodium (mg)'], [...S.value.log].sort((a, b) => a.t - b.t).map((e) => [e.day, time(e.t), e.meal, e.name, e.brand, e.qty, e.unit, e.g && Math.round(e.g), e.n.kcal, e.lo, e.hi, e.n.p, e.n.c, e.n.f, e.n.fib, e.n.sug, e.n.sat, e.n.na])),
  workouts: () => { const us = S.value.profile.units === 'us'; return table(['Date', 'Workout', 'Exercise', 'Set', us ? 'Weight (lb)' : 'Weight (kg)', 'Reps', 'Warm-up'], S.value.sessions.flatMap((s) => s.items.flatMap((i) => i.sets.filter((x) => x.done).map((x, k) => [dayOf(s.start), s.name, i.name, k + 1, Math.round(x.kg * (us ? LB : 1) * 4) / 4, x.reps, x.warm ? 'yes' : ''])))); },
  progress: () => { const us = S.value.profile.units === 'us'; const days = new Set([...S.value.weights.map((w) => w.day), ...Object.keys(S.value.steps), ...S.value.nights.map((n) => dayOf(n.end))]); return table(['Date', us ? 'Weight (lb)' : 'Weight (kg)', 'Steps', 'Sleep (hours)'], [...days].sort().map((d) => { const w = S.value.weights.find((x) => x.day === d), n = S.value.nights.find((x) => dayOf(x.end) === d); return [d, w && Math.round(w.kg * (us ? LB : 1) * 10) / 10, S.value.steps[d]?.n, n && Math.round((n.end - n.start) / 36e4) / 10]; })); },
};
export const exportAll = () => { const { ai, fdcKey, ...rest } = S.value; return JSON.stringify(rest, null, 1); };
