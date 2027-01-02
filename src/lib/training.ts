import { S, set } from './store';
import type { PDay, PItem, Program, Session, SItem, SetLog } from './types';
import { dayOf, load, num, wu, uid } from './util';
import { exById } from './exercises';
import { PATTERNS, type Gear } from '../data/patterns';
import { e1rm, repRange, suggest, type Ask } from './split';
import { applyStyle, counts, ladder, ladderText, needsMax, roundKg, stepFor, wavePlan, withPlan, type Line_, type Rung } from './sets';

export const U = () => S.value.profile.units;
type Named = { exId?: string; name: string };
export const keyOf = (i: Named) => i.exId ?? i.name;
export const same = (a: Named, b: Named) => (a.exId && b.exId ? a.exId === b.exId : a.name === b.name);
let memo: { from?: Session[]; list: Session[] } = { list: [] };
/** Finished workouts, newest first. Sorted once per change, because many rows ask for it. */
export const ended = () => { const from = S.value.sessions; if (memo.from !== from) memo = { from, list: from.filter((s) => s.end).sort((a, b) => b.start - a.start) }; return memo.list; };
export const timed = (r: string) => /\bsec|\d\s*s\b/i.test(r);
export const cardio = (i: { section?: string; reps: string }) => i.section === 'cardio' || /min/i.test(i.reps);
/** The hard sets from the last time this exercise was done. */
export const lastSets = (i: Named) => { for (const s of ended()) { const x = s.items.find((y) => same(y, i)), d = x?.sets.filter((q) => q.done && counts(q)); if (d?.length) return { day: dayOf(s.start), at: s.start, sets: d }; } return null; };
export const bestOf = (i: SItem) => Math.max(0, ...i.sets.filter((q) => q.done && counts(q)).map((q) => e1rm(q.kg, q.reps)));
export const volumeOf = (x: Session) => x.items.reduce((a, i) => a + (i.assist ? 0 : i.sets.filter((q) => q.done && !q.warm).reduce((b, q) => b + q.kg * (timed(i.reps) ? 0 : q.reps), 0)), 0);

/* ---------- maxes ---------- */
export const maxOf = (i: Named & { maxKg?: number }): number | undefined => { const h = S.value.maxes[keyOf(i)]; return h?.length ? h[h.length - 1].kg : i.maxKg; };
/** Best estimated max from the last twelve weeks of logged sets. */
export const loggedMax = (i: Named): number => { const from = Date.now() - 84 * 864e5; return Math.max(0, ...ended().filter((s) => s.start >= from).flatMap((s) => s.items.filter((y) => same(y, i) && !y.assist && !timed(y.reps)).map(bestOf))); };
export const setMax = (i: Named, kg: number, how: 'typed' | 'logged' = 'typed') => set((s) => { const k = keyOf(i), d = dayOf(), h = (s.maxes[k] ?? []).filter((x) => x.day !== d); return { maxes: { ...s.maxes, [k]: kg > 0 ? [...h, { kg, day: d, how }] : h } }; });

/** The max to work with: the saved one, or an estimate from logged sets until there is one. */
export const workingMax = (i: Named & { maxKg?: number }) => maxOf(i) || loggedMax(i) || undefined;
export const guessing = (i: PItem) => needsMax(i.plan) && !maxOf(i) && loggedMax(i) > 0;

/* ---------- weights ---------- */
export const roundFor = (i: Named) => { const u = U(), step = stepFor(exById(i.exId)?.equipment, u, S.value.lift); return (kg: number) => roundKg(kg, step, u); };
/** What to lift next: the last time's result moved on, unless the weight was typed in after that. */
export const nextWork = (i: PItem) => { if (cardio(i) || needsMax(i.plan)) return null; const l = lastSets(i); if (!l || (i.kgAt ?? 0) > l.at) return null; return suggest(l.sets, i.reps, U() === 'us', i.assist); };
export const ladderFor = (i: PItem): Rung[] => ladder(i, { max: needsMax(i.plan) ? workingMax(i) : undefined, work: nextWork(i)?.kg, round: roundFor(i) });
export const showKg = (kg: number) => num(load(kg, U()), 2);
/** One or two short lines: warm-ups, then working sets. */
/** The unit is written once, next to the first weight. */
const withUnit = (t: string, unit: string) => (/ at [\d.,]*\d/.test(t) ? t.replace(/( at [\d.,]*\d)/, `$1 ${unit}`) : t.replace(/^([\d.,]+)/, `$1 ${unit}`));
export const rowText = (i: PItem): Line_[] => (cardio(i) ? [{ kind: 'work', text: i.reps }] : ladderText(ladderFor(i), showKg).map((x) => (x.loaded ? { ...x, text: withUnit(x.text, wu(U()) + (i.assist ? ' help' : '')) } : x)));
export const missingMax = (i: PItem) => needsMax(i.plan) && !workingMax(i) && !(i.kg > 0);

/* ---------- plans ---------- */
/** A plan with weekdays remembers when they were first set, so no day before that counts as missed. */
export const putProgram = (q: Program) => set((s) => { const wd = q.days.some((d) => d.wd?.length), p = wd && !q.since ? { ...q, since: dayOf() } : !wd && q.since ? { ...q, since: undefined } : q; return { programs: s.programs.some((x) => x.id === p.id) ? s.programs.map((x) => (x.id === p.id ? p : x)) : [...s.programs, p] }; });
export const activePlan = () => S.value.programs.find((x) => x.id === S.value.active) ?? S.value.programs[0];
export const blankPlan = (): Program => ({ id: uid(), name: 'My plan', next: 0, days: [{ id: uid(), name: 'Day 1', items: [] }] });
/** One move that works a single muscle gets a shorter warm-up. */
export const light = (i: Named) => { const e = exById(i.exId); return !!e && !e.compound; };
const loadable = (i: PItem) => !cardio(i) && i.section !== 'warm';
/** Put a set style on an item. Body-only moves skip percent styles, because there is no weight to take a share of. */
export const styled = (i: PItem, style: string): PItem => {
  if (!loadable(i)) return i;
  const next = applyStyle(i, style, S.value.styles, light(i)), e = exById(i.exId);
  return needsMax(next.plan) && (e?.equipment === 'bodyweight' || e?.equipment === 'bands' || timed(i.reps)) ? applyStyle(i, 'straight') : next;
};
export const styleDay = (d: PDay, style: string): PDay => ({ ...d, items: d.items.map((i) => styled(i, style)) });
export const newItem = (exId: string, name: string): PItem => { const i: PItem = { exId, name, sets: 3, reps: '8-12', rest: S.value.lift.rest ?? 90, kg: 0, section: 'main' }, e = exById(exId); return e?.cat === 'cardio' ? { ...i, section: 'cardio', sets: 1, reps: '20 min', rest: 0 } : S.value.lift.style && S.value.lift.style !== 'straight' ? styled(i, S.value.lift.style) : i; };
/** Wave styles move to their next week once the exercise has been done. */
export const moveWave = (i: PItem): PItem => { if (i.style !== '531') return i; const w = ((i.wave ?? 0) + 1) % 4; return { ...withPlan(i, wavePlan(w), '531'), wave: w }; };

/* ---------- tastes ---------- */
export const banned = () => Object.entries(S.value.exNotes).filter(([, n]) => n.never).map(([k]) => k);
export const loved = () => Object.entries(S.value.exNotes).filter(([, n]) => n.fav).map(([k]) => k);
/** Liking and never wanting rule each other out. */
export const taste = (id: string, t: 'fav' | 'never' | null) => set((s) => ({ exNotes: { ...s.exNotes, [id]: { ...(s.exNotes[id] ?? { links: [], media: [] }), fav: t === 'fav', never: t === 'never' } } }));
const GOAL_STYLE = { lose: 'fatloss', gain: 'hypertrophy', recomp: 'hypertrophy', maintain: 'general' } as const;
const FIRST = (): Ask => ({ style: GOAL_STYLE[S.value.profile.goal], days: 3, minutes: 60, gear: ['barbell', 'dumbbell', 'machine', 'cable', 'bar'], level: 1, focus: [], avoid: [], like: [], never: [], split: 'auto', set: 'straight' });
/** The answers from last time, or a first guess from the goal, with the exercises they like and never want. */
export const savedAsk = (): Ask => ({ ...FIRST(), ...(S.value.ask as Partial<Ask> | undefined), ban: banned(), love: loved() });
export const keepAsk = (a: Ask) => { const { ban: _b, love: _l, ...rest } = a; set(() => ({ ask: rest })); };
export const gearOf = (id?: string): Gear | undefined => { const o = Object.values(PATTERNS).flatMap((p) => p.options).find((x) => x.id === id); if (o) return o.gear; const e = exById(id)?.equipment; return e === 'EZ bar' ? 'barbell' : e === 'kettlebells' ? 'kettlebell' : (['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'bands'] as string[]).includes(e ?? '') ? (e as Gear) : undefined; };

/* ---------- workouts ---------- */
export function toItem(i: PItem): SItem {
  const l = lastSets(i), sg = nextWork(i), rungs = ladderFor(i), base = { exId: i.exId, name: i.name, target: i.target, rest: i.rest, reps: i.reps, media: i.media, section: i.section, assist: i.assist, ...(i.ss ? { ss: i.ss } : {}), ...(i.style ? { style: i.style } : {}) };
  if (cardio(i)) return { ...base, sets: [{ kg: 0, reps: 1, done: false }] };
  return { ...base, sets: rungs.map((r, k): SetLog => { const again = !i.plan && sg?.dir === 0 && l ? l.sets[Math.min(k, l.sets.length - 1)].reps : 0; return { kg: r.kg, reps: again || repRange(r.reps)[0], done: false, ...(r.kind === 'warm' ? { warm: true } : {}), ...(i.plan ? { kind: r.kind, goal: r.reps, rest: r.rest, ...(r.every ? { every: r.every } : {}) } : {}) }; }) };
}
/** Everything a finished workout changes: history, the plan's place, waves. */
export function finishWith(x: Session) {
  set((s) => ({
    sessions: [...s.sessions, x],
    programs: s.programs.map((p) => (p.id === x.programId && x.dayIdx != null && p.days[x.dayIdx] ? { ...p, next: (x.dayIdx + 1) % p.days.length, days: p.days.map((d, k) => (k === x.dayIdx ? { ...d, items: d.items.map((i) => (x.items.some((y) => same(y, i)) ? moveWave(i) : i)) } : d)) } : p)),
  }));
}
/** New personal bests in a workout compared with what came before it. */
export const records = (x: Session, before: Session[]) => x.items.filter((i) => { if (i.assist || timed(i.reps)) return false; const b = bestOf(i), old = before.flatMap((s) => s.items.filter((y) => same(y, i)).map(bestOf)); return b > 0 && old.length > 0 && b > Math.max(...old) + 0.01; });
/** Exercises whose logged sets point to a higher max than the one on file. Only offered, never changed by itself. */
export const maxOffers = (x: Session) => x.items.flatMap((i) => { const m = maxOf(i), b = i.assist || timed(i.reps) ? 0 : bestOf(i), step = stepFor(exById(i.exId)?.equipment, U(), S.value.lift), r = roundKg(b, step, U()); return m && r > m + 0.1 ? [{ i, from: m, to: r }] : []; });

/** Minutes a workout took, or nothing when no time was logged. */
export const minutesOf = (x: Session) => (x.untimed || !x.end ? undefined : Math.max(0, (x.end - x.start) / 6e4));
/** A workout logged afterwards. Sets are only filled in when the person says they did them as planned. */
export function logged(o: { plan?: Program; di?: number; name: string; start: number; minutes?: number; asPlanned?: boolean }): Session {
  const d = o.di != null ? o.plan?.days[o.di] : undefined, tick = (i: SItem): SItem => ({ ...i, sets: i.sets.map((q) => ({ ...q, done: true })) });
  return { id: uid(), start: o.start, end: o.start + (o.minutes ?? 0) * 6e4, name: d?.name ?? o.name, ...(d ? { programId: o.plan!.id, dayIdx: o.di } : {}), items: d && o.asPlanned ? d.items.map(toItem).map(tick) : [], claimed: true, ...(o.minutes ? {} : { untimed: true }) };
}
/** Where to go after ticking a set: the next exercise of the superset, or the same one after a rest. */
export function afterSet(items: SItem[], k: number, j: number): { next: number; rest: number } {
  const i = items[k], rest = i.sets[j]?.rest ?? i.rest, undone = (x: SItem) => !x.skip && x.sets.some((q) => !q.done), first = () => { const a = items.findIndex((x, n) => n > k && undone(x)); return a >= 0 ? a : items.findIndex(undone); };
  const group = i.ss ? items.map((x, n) => (x.ss === i.ss ? n : -1)).filter((n) => n >= 0) : [];
  if (group.length > 1) {
    const later = group.find((n) => n > k && !items[n].skip && items[n].sets[j] && !items[n].sets[j].done); if (later != null) return { next: later, rest: 0 };
    const round = group.find((n) => undone(items[n])); return { next: round ?? first(), rest };
  }
  return { next: undone(i) ? k : first(), rest };
}
