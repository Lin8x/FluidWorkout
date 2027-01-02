import { signal, computed, effect } from '@preact/signals';
import type { State, Entry, Nutri, Targets } from './types';
import { native } from './platform';
import { dayOf, dateOf, addDays, uid } from './util';
import { planFor } from './nutrition';

export const blank = (): State => ({
  v: 1, onboarded: false,
  profile: { name: '', sex: 'male', birth: '2000-01-01', heightCm: 175, kg: 80, activity: 1.45, units: 'us', goal: 'lose', rate: 0.5 },
  buddy: { species: 'wolf', color: '#7c8cff', wear: 'none', name: 'Blu' },
  goals: { mode: 'auto', unit: 'g', custom: { kcal: 2200, p: 160, c: 220, f: 70 }, byDay: {}, byMeal: null, addExercise: false, netCarbs: false, dash: 'macros', waterMl: 2500, steps: 8000 },
  log: [], foods: [], favs: [], meals: [], recipes: [], weights: [], photos: [], photoPlan: { every: 1, unit: 'week', remind: false }, programs: [], sessions: [], exNotes: {}, customEx: [], walks: [],
  steps: {}, burn: {}, nights: [], fasts: [], water: {}, labs: [], health: { on: false, write: true }, ai: { key: '', model: 'claude-opus-5-6' }, theme: 'auto',
  trackers: [], marks: [], track: { on: {}, order: [] }, moved: [],
  maxes: {}, styles: [], lift: { steps: { us: {}, metric: {} }, bar: { us: 45, metric: 20 } },
});
export const S = signal<State>(blank());
export const ready = signal(false);
export const set = (fn: (s: State) => Partial<State>) => { S.value = { ...S.value, ...fn(S.value) }; };
export const today = signal(dayOf());
export const day = signal(dayOf());
/** Move on to the new date at midnight, and at once when the app comes back after a night in the background. */
export const newDay = () => { const d = dayOf(); if (d !== today.value) { if (day.value === today.value) day.value = d; today.value = d; } };
setInterval(newDay, 30_000);

/* ---------- storage: files inside the app on phones, IndexedDB in browsers ---------- */
let dbp: Promise<IDBDatabase> | undefined;
const db = () => (dbp ??= new Promise((ok, no) => { const r = indexedDB.open('fluidworkout', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
const idb = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> => { const d = await db(); return new Promise((ok, no) => { const r = f(d.transaction('kv', mode).objectStore('kv')); r.onsuccess = () => ok(r.result as T); r.onerror = () => no(r.error); }); };
const fs = async () => { const m = await import('@capacitor/filesystem'); return { F: m.Filesystem, at: { directory: m.Directory.Data }, utf8: m.Encoding.UTF8 }; };
const b64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok((r.result as string).split(',')[1]); r.onerror = no; r.readAsDataURL(b); });

export async function putBlob(b: Blob): Promise<string> {
  const key = 'm_' + uid();
  if (native) { const { F, at } = await fs(); await F.writeFile({ path: `media/${key}`, data: await b64(b), recursive: true, ...at }); await F.writeFile({ path: `media/${key}.t`, data: btoa(b.type), ...at }); }
  else await idb('readwrite', (s) => s.put(b, key));
  return key;
}
const urls = new Map<string, Promise<string>>();
export const blobUrl = (key: string) => { let u = urls.get(key); if (!u) urls.set(key, (u = getBlob(key).then((b) => (b ? URL.createObjectURL(b) : '')))); return u; };
export async function getBlob(key: string): Promise<Blob | undefined> {
  if (!native) return idb<Blob | undefined>('readonly', (s) => s.get(key));
  const { F, at } = await fs();
  try { const [d, t] = await Promise.all([F.readFile({ path: `media/${key}`, ...at }), F.readFile({ path: `media/${key}.t`, ...at })]); const bin = atob(d.data as string); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: atob(t.data as string) }); } catch { return undefined; }
}
export async function dropBlob(key: string) { urls.delete(key); if (native) { const { F, at } = await fs(); await F.deleteFile({ path: `media/${key}`, ...at }).catch(() => {}); await F.deleteFile({ path: `media/${key}.t`, ...at }).catch(() => {}); } else await idb('readwrite', (s) => s.delete(key)); }

async function readState(): Promise<State | undefined> {
  if (!native) return idb<State | undefined>('readonly', (s) => s.get('state'));
  const { F, at, utf8 } = await fs();
  for (const path of ['state.json', 'state.bak.json']) { try { return JSON.parse((await F.readFile({ path, encoding: utf8, ...at })).data as string); } catch { /* try the backup */ } }
}
let queue: Promise<unknown> = Promise.resolve(); let n = 0;
const write = (s: State) => (queue = queue.then(async () => {
  if (!native) return idb('readwrite', (o) => o.put(s, 'state'));
  const { F, at, utf8 } = await fs(); const data = JSON.stringify(s);
  await F.writeFile({ path: 'state.json', data, encoding: utf8, ...at });
  if (n++ % 10 === 0) await F.writeFile({ path: 'state.bak.json', data, encoding: utf8, ...at });
}).catch((e) => { saveError.value = String(e?.message ?? e); }));
export const saveError = signal('');
/** Saved data from any earlier version, with whatever it did not have yet filled in. Nothing is removed. */
export const upgrade = (s: Partial<State>): State => { const b = blank(); return { ...b, ...s, goals: { ...b.goals, ...s.goals }, profile: { ...b.profile, ...s.profile }, lift: { ...b.lift, ...s.lift }, track: { ...b.track, ...s.track } }; };
export async function boot() {
  let s: State | undefined;
  try { s = await readState(); } catch { saveError.value = 'This view cannot keep data between visits.'; }
  const b = blank();
  // Earlier versions could fill the app with made-up days or start with a plan already in it. Both go back to a clean setup.
  if (s?.sample || (s && !s.onboarded)) s = { ...b, buddy: s.buddy, theme: s.theme };
  S.value = s ? upgrade(s) : b;
  ready.value = true;
  let t: any; let first = true;
  effect(() => { const v = S.value; if (first) { first = false; return; } clearTimeout(t); t = setTimeout(() => write(v), 250); });
  addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(t); write(S.value); } else newDay(); });
}

/* ---------- derived ---------- */
export const zero = (): Nutri => ({ kcal: 0, p: 0, c: 0, f: 0, fib: 0, sug: 0, sat: 0, na: 0 });
export const add = (a: Nutri, b: Nutri): Nutri => ({ kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f, fib: (a.fib ?? 0) + (b.fib ?? 0), sug: (a.sug ?? 0) + (b.sug ?? 0), sat: (a.sat ?? 0) + (b.sat ?? 0), na: (a.na ?? 0) + (b.na ?? 0) });
export const scale = (n: Nutri, k: number): Nutri => { const m = (v?: number | null) => (v == null ? null : Math.round(v * k * 10) / 10); return { kcal: Math.round(n.kcal * k), p: m(n.p)!, c: m(n.c)!, f: m(n.f)!, fib: m(n.fib), sug: m(n.sug), sat: m(n.sat), na: n.na == null ? null : Math.round(n.na * k) }; };
export const total = (es: Entry[]) => es.reduce((a, e) => add(a, e.n), zero());
export const byDay = computed(() => { const m = new Map<string, Entry[]>(); for (const e of S.value.log) { const a = m.get(e.day); a ? a.push(e) : m.set(e.day, [e]); } for (const a of m.values()) a.sort((x, y) => x.t - y.t); return m; });
export const entries = (d: string) => byDay.value.get(d) ?? [];
export const kgNow = computed(() => { const w = S.value.weights; return w.length ? w.reduce((a, b) => (b.day > a.day ? b : a)).kg : S.value.profile.kg; });
export const plan = computed(() => planFor(S.value.profile, kgNow.value));
export const targetsOn = (d: string): Targets => { const g = S.value.goals; const base = g.mode === 'custom' ? g.custom : plan.value.targets; return g.byDay[dateOf(d).getDay()] ?? base; };
/** Energy from workouts and walks recorded here, plus active energy read from the phone when it is larger. */
export const exerciseKcal = (d: string) => { const s = S.value; const mine = s.sessions.filter((x) => x.end && dayOf(x.start) === d).reduce((a, x) => a + (x.kcal ?? 0), 0) + s.walks.filter((w) => dayOf(w.start) === d).reduce((a, w) => a + w.kcal, 0); return Math.round(Math.max(mine, s.burn[d] ?? 0)); };
export const budget = (d: string) => targetsOn(d).kcal + (S.value.goals.addExercise ? exerciseKcal(d) : 0);
export const stepsOn = (d: string) => S.value.steps[d]?.n ?? S.value.walks.filter((w) => dayOf(w.start) === d).reduce((a, w) => a + w.steps, 0);
export const carbs = (n: Nutri) => (S.value.goals.netCarbs ? Math.max(0, n.c - (n.fib ?? 0)) : n.c);
export const streak = computed(() => { let d = today.value, k = 0; if (!byDay.value.has(d)) d = addDays(d, -1); while (byDay.value.has(d)) { k++; d = addDays(d, -1); } return k; });
export const logFood = (es: Omit<Entry, 'id'>[]) => { const a = es.map((e) => ({ ...e, id: uid() })); set((s) => ({ log: [...s.log, ...a] })); import('./health').then((h) => h.writeFood(a)).catch(() => {}); return a; };
export const logWeight = (d: string, kg: number, src?: string) => { set((s) => ({ weights: [...s.weights.filter((w) => w.day !== d), { day: d, kg, src }].sort((a, b) => a.day.localeCompare(b.day)) })); if (!src) import('./health').then((h) => h.writeWeight(d, kg)).catch(() => {}); };
