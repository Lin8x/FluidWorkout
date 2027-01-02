import { computed } from '@preact/signals';
import { S, set } from './store';
import type { Mark, Tracker } from './types';
import { addDays, avg, dayOf, num, uid, weekOf } from './util';

/* ---------- what can be measured ---------- */
const t = (group: Tracker['group'], id: string, name: string, kind: Tracker['kind'], o: Partial<Tracker> = {}): Tracker => ({ id, name, kind, group, ...o });
export const BUILT: Tracker[] = [
  t('mind', 'mood', 'Mood', 'scale', { words: ['Low', 'Meh', 'Okay', 'Good', 'Great'], icon: 'heart' }), t('mind', 'energy', 'Energy', 'scale', { words: ['Empty', 'Low', 'Okay', 'Good', 'Full'], icon: 'bolt' }),
  t('mind', 'stress', 'Stress', 'scale', { words: ['None', 'Little', 'Some', 'High', 'Very high'], most: true, icon: 'flame' }), t('mind', 'sore', 'Soreness', 'scale', { words: ['None', 'Little', 'Some', 'Sore', 'Very sore'], most: true, icon: 'body' }),
  t('mind', 'mindful', 'Mindful minutes', 'time', { add: true, goal: 10, step: 5, icon: 'moon' }), t('mind', 'outdoors', 'Time outdoors', 'time', { add: true, goal: 30, step: 10, icon: 'pin' }),
  t('mind', 'reading', 'Reading', 'time', { add: true, goal: 20, step: 10, icon: 'book' }), t('mind', 'screen', 'Screen time', 'time', { add: true, goal: 120, step: 15, most: true, icon: 'search' }),
  ...([['waist', 'Waist', 90], ['hips', 'Hips', 100], ['chest', 'Chest', 100], ['arm', 'Arm', 35], ['thigh', 'Thigh', 55], ['neck', 'Neck', 38]] as const).map(([id, n]) => t('body', id, n, 'num', { unit: 'cm', step: 0.5, lo: 10, hi: 250, icon: 'scale' })),
  t('body', 'fat', 'Body fat', 'num', { unit: '%', step: 0.5, lo: 2, hi: 70, icon: 'scale' }),
  t('vitals', 'bp', 'Blood pressure', 'pair', { unit: 'mmHg', step: 1, lo: 40, hi: 260, icon: 'heart' }), t('vitals', 'rhr', 'Resting heart rate', 'num', { unit: 'bpm', step: 1, lo: 25, hi: 200, icon: 'heart' }), t('vitals', 'hrv', 'Heart rate variability', 'num', { unit: 'ms', step: 1, lo: 1, hi: 300, icon: 'heart' }),
  t('vitals', 'glucose', 'Blood glucose', 'num', { unit: 'mg/dL', step: 1, lo: 20, hi: 600, icon: 'drop' }), t('vitals', 'spo2', 'Blood oxygen', 'num', { unit: '%', step: 1, lo: 50, hi: 100, icon: 'drop' }), t('vitals', 'temp', 'Body temperature', 'num', { unit: '°C', step: 0.1, lo: 30, hi: 44, icon: 'flame' }),
  t('intake', 'caffeine', 'Caffeine', 'num', { unit: 'mg', add: true, step: 40, goal: 400, most: true, icon: 'bolt' }), t('intake', 'alcohol', 'Alcohol', 'num', { unit: 'drinks', add: true, step: 1, goal: 1, most: true, icon: 'drop' }), t('intake', 'nicotine', 'Nicotine', 'num', { unit: 'times', add: true, step: 1, goal: 0, most: true, icon: 'flame' }),
  t('intake', 'pills', 'Supplements and medicines', 'list', { items: [], icon: 'check' }),
  t('cycle', 'period', 'Period', 'scale', { words: ['Spotting', 'Light', 'Medium', 'Heavy'], icon: 'drop' }),
];
export const GROUP_NAMES: Record<Tracker['group'], string> = { mind: 'Mind and day', body: 'Body measurements', vitals: 'Health readings', intake: 'What goes in', cycle: 'Cycle', habits: 'Habits', own: 'My own' };
/** Built-in trackers, with the person's own changes (a goal, a checklist) on top, then everything they made. */
export const trackers = computed(() => { const own = S.value.trackers, by = new Map(own.map((x) => [x.id, x])); return [...BUILT.map((b) => ({ ...b, ...by.get(b.id) })), ...own.filter((x) => !BUILT.some((b) => b.id === x.id))]; });
export const trackerOf = (id: string) => trackers.value.find((x) => x.id === id);
export const putTracker = (x: Tracker) => set((s) => ({ trackers: s.trackers.some((y) => y.id === x.id) ? s.trackers.map((y) => (y.id === x.id ? x : y)) : [...s.trackers, x] }));

/* ---------- cards and features ---------- */
export interface Feature { id: string; name: string; line: string; icon: string; wide?: boolean }
export const CORE: Feature[] = [
  { id: 'train', name: 'Workouts', line: 'Your plan for the day', icon: 'lift', wide: true }, { id: 'cal', name: 'Calories', line: 'What you ate against your target', icon: 'flame', wide: true }, { id: 'macros', name: 'Nutrients', line: 'Protein, carbs and fat, or the three you chose', icon: 'food', wide: true },
  { id: 'steps', name: 'Steps', line: 'Steps and walks', icon: 'walk' }, { id: 'water', name: 'Water', line: 'Glasses through the day', icon: 'drop' }, { id: 'sleep', name: 'Sleep', line: 'Last night', icon: 'moon' }, { id: 'fast', name: 'Fasting', line: 'A fasting timer', icon: 'clock' }, { id: 'weight', name: 'Weight', line: 'Your latest weigh-in', icon: 'scale' },
  { id: 'habits', name: 'Habits', line: 'Things you want to do each week', icon: 'check', wide: true }, { id: 'tips', name: 'Suggestions', line: 'A few ideas from what you logged', icon: 'spark', wide: true }, { id: 'digest', name: 'Weekly digest', line: 'Your week in short', icon: 'chart', wide: true },
];
const TAIL = ['tips', 'digest'];
export const features = computed<Feature[]>(() => [...CORE.filter((x) => !TAIL.includes(x.id)), ...trackers.value.filter((x) => x.group !== 'habits').map((x) => ({ id: x.id, name: x.name, line: GROUP_NAMES[x.group], icon: x.icon ?? 'chart', wide: x.kind === 'scale' || x.kind === 'list' })), ...CORE.filter((x) => TAIL.includes(x.id))]);
/** The eleven core parts start on, as they were before they could be turned off. Habits and every extra measure start off. */
export const isOn = (id: string) => S.value.track.on[id] ?? (id !== 'habits' && CORE.some((c) => c.id === id));
/** Everything shown on Today, in the person's order. Anything they never placed follows in the usual order. */
export const shown = computed(() => { const all = features.value.filter((f) => isOn(f.id)), o = S.value.track.order, at = (id: string) => { const i = o.indexOf(id); return i < 0 ? 1e3 + all.findIndex((f) => f.id === id) : i; }; return [...all].sort((a, b) => at(a.id) - at(b.id)); });
/** Something new goes above the suggestions and the digest, which close the page. */
const place = (o: string[], id: string) => { if (!o.length) return o; const l = o.filter((x) => x !== id), i = l.findIndex((x) => TAIL.includes(x)); l.splice(i < 0 ? l.length : i, 0, id); return l; };
export const turn = (id: string, on: boolean) => set((s) => ({ track: { on: { ...s.track.on, [id]: on }, order: on ? place(s.track.order, id) : s.track.order.filter((x) => x !== id) } }));
export const arrange = (ids: string[]) => set((s) => ({ track: { ...s.track, order: ids } }));

/* ---------- readings ---------- */
/** All readings of each tracker, oldest first. */
export const marksBy = computed(() => { const m = new Map<string, Mark[]>(); for (const x of S.value.marks) { const l = m.get(x.k); l ? l.push(x) : m.set(x.k, [x]); } for (const l of m.values()) l.sort((a, b) => a.day.localeCompare(b.day) || a.t - b.t); return m; });
export const marksOf = (id: string) => marksBy.value.get(id) ?? [];
export const on = (id: string, d: string) => marksOf(id).filter((x) => x.day === d);
/** One number for a day: sums for things that add up, the average for 1 to 5, the last reading otherwise. */
export function valueOn(x: Tracker, d: string): number | undefined { return fold(x, on(x.id, d)); }
const fold = (x: Tracker, l: Mark[]) => (!l.length ? undefined : x.add || x.kind === 'list' ? l.reduce((a, m) => a + m.v, 0) : x.kind === 'scale' ? avg(l.map((m) => m.v)) : l[l.length - 1].v);
export const byDayOf = (x: Tracker): [string, number][] => { const m = new Map<string, Mark[]>(); for (const r of marksOf(x.id)) { const l = m.get(r.day); l ? l.push(r) : m.set(r.day, [r]); } return [...m].map(([d, l]) => [d, fold(x, l)!]); };
/** Save a reading. Things that add up keep every entry; the rest keep one per day unless the time matters. */
export function mark(x: Tracker, d: string, v: number, o: Partial<Mark> = {}): Mark {
  const m: Mark = { id: uid(), k: x.id, day: d, t: d === dayOf() ? Date.now() : +new Date(`${d}T12:00`), v, ...o }, one = !x.add && x.group !== 'vitals' && x.kind !== 'list';
  set((s) => ({ marks: [...(one ? s.marks.filter((y) => !(y.k === x.id && y.day === d)) : s.marks), m] })); return m;
}
export const unmark = (id: string) => set((s) => ({ marks: s.marks.filter((x) => x.id !== id) }));
export const toggleMark = (x: Tracker, d: string, item?: string) => { const l = on(x.id, d).filter((m) => m.item === item); if (l.length) { set((s) => ({ marks: s.marks.filter((m) => !l.some((y) => y.id === m.id)) })); return false; } mark(x, d, 1, item ? { item } : {}); return true; };
export const habits = () => S.value.trackers.filter((x) => x.group === 'habits');
/** Times done in the week of a date, against the weekly goal. */
export const weekCount = (x: Tracker, d: string) => { const w = weekOf(d), by = new Set(marksOf(x.id).filter((m) => m.v > 0).map((m) => m.day)); return w.filter((y) => by.has(y)).length; };
/** Weeks in a row the goal was met. The current week only ever adds. */
export const weeksKept = (x: Tracker, d: string) => { const g = x.goal || 7; let n = weekCount(x, d) >= g ? 1 : 0; for (let k = 1; k < 200 && weekCount(x, addDays(d, -7 * k)) >= g; k++) n++; return n; };

/* ---------- units ---------- */
export interface Shown { unit: string; to: (v: number) => number; from: (v: number) => number; step: number; dec: number }
/** Lengths, glucose and temperature are stored in one unit and shown in the person's. */
export function display(x: Tracker): Shown {
  const us = S.value.profile.units === 'us', same = (v: number) => v, k = (unit: string, a: number, step: number, dec: number): Shown => ({ unit, to: (v) => v * a, from: (v) => v / a, step, dec });
  if (x.unit === 'cm') return us ? k('in', 1 / 2.54, 0.25, 2) : k('cm', 1, 0.5, 1);
  if (x.unit === '°C' && us) return { unit: '°F', to: (v) => v * 1.8 + 32, from: (v) => (v - 32) / 1.8, step: 0.1, dec: 1 };
  if (x.id === 'glucose' && !us) return k('mmol/L', 1 / 18.016, 0.1, 1);
  return { unit: x.kind === 'time' ? 'min' : x.unit ?? '', to: same, from: same, step: x.step ?? 1, dec: x.step && x.step % 1 ? 1 : 0 };
}
export const sayValue = (x: Tracker, m?: { v: number; v2?: number }): string => { if (!m) return ''; const u = display(x); if (x.kind === 'scale') return x.words?.[Math.round(m.v) - 1] ?? num(m.v, 1); if (x.kind === 'yes') return m.v ? 'Done' : 'No'; if (x.kind === 'pair') return `${num(m.v)}/${num(m.v2 ?? 0)}`; return `${num(u.to(m.v), u.dec)}${u.unit ? ` ${u.unit}` : ''}`; };
