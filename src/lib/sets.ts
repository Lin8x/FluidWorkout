import type { PItem, SetKind, SetSpec, LiftSetup } from './types';
import { LB } from './util';
type U = 'us' | 'metric';

/* ---------- loadable weights ---------- */
const STEPS: Record<U, Record<string, number>> = {
  us: { barbell: 5, 'EZ bar': 5, dumbbell: 2.5, machine: 5, cable: 2.5, kettlebells: 5, other: 2.5 },
  metric: { barbell: 2.5, 'EZ bar': 2.5, dumbbell: 2, machine: 5, cable: 2.5, kettlebells: 4, other: 1.25 },
};
export const STEP_KINDS: [string, string][] = [['barbell', 'Barbell'], ['EZ bar', 'EZ bar'], ['dumbbell', 'Dumbbells'], ['machine', 'Machines'], ['cable', 'Cables'], ['kettlebells', 'Kettlebells'], ['other', 'Everything else']];
/** The smallest change for this equipment, in the person's own units. */
export const stepFor = (equipment: string | undefined, u: U, l?: LiftSetup) => { const k = equipment && equipment in STEPS[u] ? equipment : 'other'; return l?.steps[u]?.[k] || STEPS[u][k]; };
/** Round a weight in kg to something that can be loaded, worked out in the person's units. */
export const roundKg = (kg: number, step: number, u: U) => { if (kg <= 0) return 0; const k = u === 'us' ? LB : 1, v = Math.round((kg * k) / step + 1e-6) * step; return Math.max(v, Math.min(step, kg * k)) / k; };
const PLATES: Record<U, number[]> = { us: [45, 35, 25, 10, 5, 2.5], metric: [25, 20, 15, 10, 5, 2.5, 1.25] };
/** Plates for each side of the bar. `left` is what the plates cannot make up. */
export function plates(total: number, bar: number, u: U): { side: number[]; left: number } | null {
  if (total < bar - 0.01) return null;
  let rest = (total - bar) / 2; const side: number[] = [];
  for (const p of PLATES[u]) while (rest >= p - 0.01) { side.push(p); rest -= p; }
  return { side, left: Math.round(rest * 200) / 100 };
}

/* ---------- set lists ---------- */
export const KINDS: Record<SetKind, { name: string; short: string }> = {
  warm: { name: 'Warm-up', short: 'W' }, work: { name: 'Working', short: '' }, top: { name: 'Top set', short: 'T' }, back: { name: 'Back-off', short: 'B' },
  drop: { name: 'Drop', short: 'D' }, amrap: { name: 'As many as you can', short: 'A' }, timed: { name: 'Timed', short: 's' },
};
/** Sets that say something about strength: not warm-ups, back-offs or drops. */
export const counts = (s: { warm?: boolean; kind?: SetKind }) => !s.warm && s.kind !== 'warm' && s.kind !== 'back' && s.kind !== 'drop';
export const isWarm = (s: { warm?: boolean; kind?: SetKind }) => !!s.warm || s.kind === 'warm';
const many = (n: number, s: SetSpec): SetSpec[] => Array.from({ length: n }, () => ({ ...s }));
const warm = (pct: number, reps: string): SetSpec => ({ kind: 'warm', reps, pct, of: 'work', rest: 60 });
const pct = (p: number, reps: string, kind: SetKind = 'work', rest?: number): SetSpec => ({ kind, reps, pct: p, of: 'max', ...(rest ? { rest } : {}) });
const share = (p: number, reps: string, kind: SetKind, rest?: number): SetSpec => ({ kind, reps, pct: p, of: 'work', ...(rest != null ? { rest } : {}) });

export interface Style_ { id: string; name: string; line: string; max?: boolean; make: (i: { sets: number; reps: string; light?: boolean }) => SetSpec[] }
/** 5/3/1 style waves. Percentages already include the usual 90 percent training max. */
const WAVES: [number, string][][] = [[[0.585, '5'], [0.675, '5'], [0.765, '5']], [[0.63, '3'], [0.72, '3'], [0.81, '3']], [[0.675, '5'], [0.765, '3'], [0.855, '1']], [[0.36, '5'], [0.45, '5'], [0.54, '5']]];
export const WAVE_NAMES = ['Week of 5', 'Week of 3', 'Week of 5, 3, 1', 'Easy week'];
export const wavePlan = (w: number): SetSpec[] => { const k = ((w % 4) + 4) % 4; return WAVES[k].map(([p, r], i) => pct(p, r, i === 2 && k < 3 ? 'amrap' : 'work', 180)); };
export const SET_STYLES: Style_[] = [
  { id: 'straight', name: 'Same weight', line: 'The same weight and reps on every set', make: (i) => many(i.sets, { kind: 'work', reps: i.reps }) },
  { id: 'warmmax', name: 'Warm-ups and max', line: 'Enter your max. Warm-ups ramp up, then working sets at 75%', max: true, make: (i) => [...(i.light ? [warm(0.6, '10')] : [warm(0.5, '10'), warm(0.75, '5')]), ...many(i.sets, pct(0.75, i.reps))] },
  { id: 'top', name: 'Top set, then lighter', line: 'One hard set, then sets at 85% of it', make: (i) => [warm(0.5, '8'), warm(0.75, '4'), { kind: 'top', reps: '5-8' }, ...many(Math.max(1, i.sets - 1), share(0.85, '8-10', 'back'))] },
  { id: 'pyramid', name: 'Pyramid', line: 'Heavier each set, with fewer reps', max: true, make: () => [pct(0.6, '12'), pct(0.68, '10'), pct(0.75, '8'), pct(0.8, '6')] },
  { id: 'reverse', name: 'Reverse pyramid', line: 'Heaviest set first, then lighter with more reps', make: () => [warm(0.5, '8'), warm(0.75, '3'), { kind: 'top', reps: '4-6' }, share(0.9, '6-8', 'back'), share(0.8, '8-10', 'back')] },
  { id: '5x5', name: '5 by 5', line: 'Five sets of five, about 80% of your max', max: true, make: () => [warm(0.5, '5'), warm(0.75, '3'), ...many(5, pct(0.8, '5', 'work', 180))] },
  { id: '531', name: '5/3/1 waves', line: 'A four week wave that changes after each workout', max: true, make: () => wavePlan(0) },
  { id: 'drop', name: 'Drop sets', line: 'After the last set, cut the weight and keep going', make: (i) => [...many(i.sets, { kind: 'work', reps: i.reps }), share(0.75, '8-12', 'drop', 0), share(0.55, '8-12', 'drop', 0)].map((s, k, a) => (k >= i.sets - 1 && k < a.length - 1 ? { ...s, rest: 0 } : s)) },
  { id: 'restpause', name: 'Rest-pause', line: 'One long set, 20 second breaths, two short ones', make: () => [warm(0.5, '8'), { kind: 'amrap', reps: '8-12', rest: 20 }, share(1, '3-5', 'back', 20), share(1, '3-5', 'back')] },
  { id: 'timed', name: 'Timed', line: 'Work for a time instead of counting reps', make: (i) => many(i.sets, { kind: 'timed', reps: '40s', rest: 30 }) },
  { id: 'emom', name: 'Every minute', line: 'A set at the start of each minute, ten times', make: () => many(10, { kind: 'work', reps: '5', every: 60 }) },
];
export const needsMax = (plan?: SetSpec[]) => !!plan?.some((s) => s.kg == null && s.pct != null && (s.of ?? 'max') === 'max');
const isWork = (k: SetKind) => k !== 'warm' && k !== 'drop' && k !== 'back';
/** Older parts of the app read `sets` and `reps`, so they always mirror the working part of the plan. */
export const withPlan = (i: PItem, plan: SetSpec[] | undefined, style?: string): PItem => {
  if (!plan?.length) { const { plan: _p, style: _s, wave: _w, ...rest } = i; return rest; }
  const hard = plan.filter((s) => s.kind !== 'warm'), base = plan.find((s) => isWork(s.kind)) ?? plan[0];
  return { ...i, plan, style, wave: style === '531' ? i.wave ?? 0 : undefined, sets: Math.max(1, hard.length), reps: base.reps };
};
export const applyStyle = (i: PItem, style: string, mine: { id: string; plan: SetSpec[] }[] = [], light = false): PItem => {
  const own = mine.find((m) => m.id === style); if (own) return withPlan(i, structuredClone(own.plan), style);
  const st = SET_STYLES.find((s) => s.id === style) ?? SET_STYLES[0];
  const timedNow = /\bsec|\d\s*s\b/i.test(i.reps) && st.id !== 'timed';
  return withPlan({ ...i, wave: 0 }, st.make({ sets: Math.min(i.plan?.filter((s) => s.kind === 'work').length || i.sets || 3, 8), reps: timedNow ? '8-12' : i.reps, light }), st.id);
};
/** The plan as a list, also for items saved before plans existed: those are equal working sets at one weight. */
export const specs = (i: PItem): SetSpec[] => i.plan?.length ? i.plan : Array.from({ length: Math.max(1, Math.min(20, i.sets)) }, () => ({ kind: i.section === 'warm' ? 'warm' as const : 'work' as const, reps: i.reps, pct: 1, of: 'work' as const }));
export interface Rung { kind: SetKind; reps: string; kg: number; rest: number; every?: number; pct?: number; of?: 'max' | 'work' }
/** Every set with the weight it comes to. `work` is the working weight to use when the plan has no percent of a max. */
export function ladder(i: PItem, o: { max?: number; work?: number; round: (kg: number) => number }): Rung[] {
  const list = specs(i), base = list.find((s) => isWork(s.kind)) ?? list[0], own = o.work ?? i.kg, max = o.max || 0;
  const ofMax = (s: SetSpec) => s.pct != null && (s.of ?? 'max') === 'max' && s.kind !== 'warm';
  const basePct = ofMax(base) ? base.pct! : 0;
  const work = base.kg ?? (basePct ? (max ? max * basePct : own) : own);
  return list.map((s) => {
    const raw = s.kg ?? (ofMax(s) ? (max ? max * s.pct! : basePct ? (work * s.pct!) / basePct : work) : s === base ? work : work * (s.pct ?? 1));
    return { kind: s.kind, reps: s.reps, kg: s.kg ?? (i.plan ? o.round(raw) : raw), rest: s.rest ?? i.rest, ...(s.every ? { every: s.every } : {}), ...(s.pct != null ? { pct: s.pct, of: s.of } : {}) };
  });
}
export interface Line_ { kind: 'warm' | 'work'; text: string; loaded?: boolean }
/** "95 x 8, 8, 8": neighbours with the same weight are written once. */
export function ladderText(rs: Rung[], show: (kg: number) => string): Line_[] {
  const out: Line_[] = [];
  for (const kind of ['warm', 'work'] as const) {
    const g: { kg: number; reps: string[] }[] = [];
    for (const r of rs.filter((x) => (x.kind === 'warm') === (kind === 'warm'))) { const l = g[g.length - 1]; if (l && Math.abs(l.kg - r.kg) < 0.01) l.reps.push(r.reps); else g.push({ kg: r.kg, reps: [r.reps] }); }
    if (!g.length) continue;
    const same = (a: string[]) => a.length > 1 && a.every((x) => x === a[0]);
    out.push({ kind, loaded: g.some((x) => x.kg > 0), text: g.map((x) => { const reps = same(x.reps) ? `${x.reps.length} × ${x.reps[0]}` : x.reps.join(', '); return x.kg > 0 ? (same(x.reps) ? `${reps} at ${show(x.kg)}` : `${show(x.kg)} × ${reps}`) : reps; }).join(', ') });
  }
  return out;
}
/** One step up or down on "8-12", "5" or "40s". Times move by five. */
export const shiftReps = (r: string, by: number) => { const k = /\d\s*s\b|sec/i.test(r) ? 5 : 1, ns = r.match(/\d+/g)?.map(Number) ?? []; if (!ns.length || Math.min(...ns) + by * k < 1) return r; return r.replace(/\d+/g, (x) => String(Number(x) + by * k)); };
