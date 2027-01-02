import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { S, blank, upgrade } from '../src/lib/store';
import type { PItem, Session, State } from '../src/lib/types';
import { LB } from '../src/lib/util';
import { PATTERNS, type Gear, type Joint } from '../src/data/patterns';
import { SPLITS, STYLES, TEMPLATES, alternatives, build, options, type Ask, type Style } from '../src/lib/split';
import { SET_STYLES, applyStyle, ladder, ladderText, needsMax, plates, roundKg, shiftReps, specs, stepFor, wavePlan, withPlan } from '../src/lib/sets';
import { afterSet, finishWith, logged, maxOffers, maxOf, minutesOf, moveWave, nextWork, records, rowText, setMax, toItem, loggedMax } from '../src/lib/training';

const ids = new Set((JSON.parse(readFileSync('public/exercises.json', 'utf8')) as any[]).map((r) => r[0]));
const lb = (n: number) => n / LB, inLb = (kg: number) => Math.round(kg * LB * 100) / 100;
const item = (o: Partial<PItem> = {}): PItem => ({ exId: 'Barbell_Curl', name: 'Barbell Curl', sets: 3, reps: '8-12', rest: 90, kg: 0, section: 'main', ...o });
const usRound = (step: number) => (kg: number) => roundKg(kg, step, 'us');
beforeEach(() => { S.value = { ...blank(), profile: { ...blank().profile, units: 'us' } }; });

describe('weights that can be loaded', () => {
  it('rounds in the person\'s own units', () => {
    expect(inLb(roundKg(lb(93.1), 5, 'us'))).toBe(95); expect(inLb(roundKg(lb(92.4), 5, 'us'))).toBe(90); expect(inLb(roundKg(lb(92.5), 5, 'us'))).toBe(95);
    expect(roundKg(61.3, 2.5, 'metric')).toBe(62.5); expect(roundKg(0, 5, 'us')).toBe(0);
    expect(inLb(roundKg(lb(3), 5, 'us'))).toBeGreaterThan(0);
  });
  it('uses the chosen step for the equipment', () => { expect(stepFor('barbell', 'us')).toBe(5); expect(stepFor('dumbbell', 'us', { steps: { us: { dumbbell: 5 }, metric: {} }, bar: { us: 45, metric: 20 } })).toBe(5); expect(stepFor('something', 'metric')).toBe(1.25); });
  it('splits a barbell into plates', () => { expect(plates(135, 45, 'us')).toEqual({ side: [45], left: 0 }); expect(plates(100, 20, 'metric')).toEqual({ side: [25, 15], left: 0 }); expect(plates(40, 45, 'us')).toBeNull(); expect(plates(46, 45, 'us')!.left).toBe(1); });
});

describe('set styles', () => {
  it('works out warm-ups and working sets from a max', () => {
    const i = applyStyle(item(), 'warmmax'), r = ladder(i, { max: lb(200), round: usRound(5) });
    expect(r.map((x) => [x.kind, inLb(x.kg), x.reps])).toEqual([['warm', 75, '10'], ['warm', 115, '5'], ['work', 150, '8-12'], ['work', 150, '8-12'], ['work', 150, '8-12']]);
    expect(ladderText(r, (k) => String(inLb(k))).map((x) => x.text)).toEqual(['75 × 10, 115 × 5', '3 × 8-12 at 150']);
  });
  it('does the same in kilograms', () => { const r = ladder(applyStyle(item({ sets: 2 }), 'warmmax'), { max: 100, round: (k) => roundKg(k, 2.5, 'metric') }); expect(r.map((x) => x.kg)).toEqual([37.5, 57.5, 75, 75]); });
  it('ramps up and never warms up heavier than the work', () => { for (const st of SET_STYLES) { const r = ladder(applyStyle(item(), st.id), { max: 100, work: 70, round: (k) => roundKg(k, 2.5, 'metric') }), w = r.filter((x) => x.kind === 'warm').map((x) => x.kg), hard = Math.max(...r.filter((x) => x.kind !== 'warm').map((x) => x.kg)); expect([...w].sort((a, b) => a - b), st.id).toEqual(w); for (const x of w) expect(x, st.id).toBeLessThan(hard); } });
  it('every style gives sensible sets', () => { for (const st of SET_STYLES) { const i = applyStyle(item(), st.id); expect(i.sets, st.id).toBe(i.plan!.filter((s) => s.kind !== 'warm').length); expect(!!st.max, st.id).toBe(needsMax(i.plan)); for (const s of i.plan!) expect(s.reps).toMatch(/\d/); } });
  it('takes back-offs from the top set', () => { const r = ladder(applyStyle(item(), 'top'), { work: 100, round: (k) => roundKg(k, 2.5, 'metric') }); expect(r.find((x) => x.kind === 'top')!.kg).toBe(100); expect(r.find((x) => x.kind === 'back')!.kg).toBe(85); });
  it('moves waves on and comes back around', () => { let i = applyStyle(item(), '531'); const tops = [0, 1, 2, 3].map(() => { const t = i.plan![2].pct; i = moveWave(i); return t; }); expect(tops).toEqual([0.765, 0.81, 0.855, 0.54]); expect(i.plan).toEqual(wavePlan(0)); });
  it('keeps a typed weight over a percent', () => { const i = applyStyle(item(), 'warmmax'), plan = i.plan!.map((s, k) => (k === 4 ? { ...s, kg: 61 } : s)); expect(ladder(withPlan(i, plan, 'warmmax'), { max: 100, round: (k) => roundKg(k, 2.5, 'metric') })[4].kg).toBe(61); });
  it('applies the person\'s own style', () => { const mine = [{ id: 'my1', name: 'Mine', plan: [{ kind: 'work' as const, reps: '6', kg: 50 }] }]; expect(applyStyle(item(), 'my1', mine).plan).toEqual(mine[0].plan); });
  it('steps reps and times', () => { expect(shiftReps('8-12', 1)).toBe('9-13'); expect(shiftReps('1', -1)).toBe('1'); expect(shiftReps('40s', 1)).toBe('45s'); expect(shiftReps('as many', 1)).toBe('as many'); });
});

describe('older plans', () => {
  it('give the same sets as before', () => {
    const old = item({ sets: 4, reps: '6-10', kg: lb(85), pct: 0.75, maxKg: lb(115) }), x = toItem(old);
    expect(specs(old)).toHaveLength(4); expect(x.sets).toHaveLength(4); expect(x.sets.every((s) => inLb(s.kg) === 85 && s.reps === 6 && !s.warm && s.kind === undefined)).toBe(true);
    expect(toItem(item({ section: 'warm' })).sets.every((s) => s.warm)).toBe(true); expect(toItem(item({ section: 'cardio', reps: '20 min' })).sets).toEqual([{ kg: 0, reps: 1, done: false }]);
  });
  it('load from 0.2.0 without losing anything', () => {
    const { maxes: _a, styles: _b, lift: _c, ...was } = blank() as State & Record<string, unknown>;
    const session: Session = { id: 's1', start: 1, end: 3.6e6, name: 'Day A', programId: 'p1', dayIdx: 0, items: [{ name: 'Row', rest: 60, reps: '8', sets: [{ kg: 40, reps: 8, done: true }] }] };
    const saved: Partial<State> = { ...(was as unknown as State), programs: [{ id: 'p1', name: 'Old plan', next: 0, days: [{ id: 'd', name: 'Day A', items: [item({ pct: 0.7, maxKg: 50 })] }] }], active: 'p1', sessions: [session], live: { ...session, id: 's2', end: undefined }, log: [{ id: 'e1' } as any], photos: [{ id: 'f' } as any], weights: [{ day: '2026-12-01', kg: 80 } as any], exNotes: { Row: { links: [], media: [], fav: true } } };
    const got = upgrade(structuredClone(saved)); for (const k of Object.keys(saved) as (keyof State)[]) if (k !== 'goals' && k !== 'profile') expect(got[k], k).toEqual(saved[k]);
    expect(got.maxes).toEqual({}); expect(got.styles).toEqual([]); expect(got.lift.bar.us).toBe(45); expect(maxOf(got.programs[0].days[0].items[0])).toBe(50);
  });
});

describe('a row in the plan', () => {
  it('names the unit once, by the first weight', () => { setMax(item(), lb(200)); expect(rowText(applyStyle(item(), 'warmmax')).map((x) => x.text)).toEqual(['75 lb × 10, 112.5 × 5', '3 × 8-12 at 150 lb']); expect(rowText(applyStyle(item(), 'pyramid'))[0].text).toBe('120 lb × 12, 135 × 10, 150 × 8, 160 × 6'); expect(rowText(item())[0].text).toBe('3 × 8-12'); });
});

describe('progress', () => {
  const sess = (sets: any[], start = Date.now() - 864e5): Session => ({ id: 'x' + start, start, end: start + 36e5, name: 'W', items: [{ exId: 'Barbell_Curl', name: 'Barbell Curl', rest: 90, reps: '8-12', sets }] });
  it('looks only at working sets', () => { S.value = { ...S.value, sessions: [sess([{ kg: lb(45), reps: 20, done: true, warm: true }, { kg: lb(80), reps: 12, done: true }, { kg: lb(80), reps: 12, done: true }, { kg: lb(50), reps: 20, done: true, kind: 'drop' }])] }; const n = nextWork(item())!; expect(n.dir).toBe(1); expect(inLb(n.kg)).toBeGreaterThan(80); expect(inLb(loggedMax(item()))).toBeCloseTo(112, 0); });
  it('leaves percent sets to the max', () => { S.value = { ...S.value, sessions: [sess([{ kg: 40, reps: 12, done: true }])] }; expect(nextWork(applyStyle(item(), 'warmmax'))).toBeNull(); });
  it('lets a weight typed later win', () => { S.value = { ...S.value, sessions: [sess([{ kg: 40, reps: 12, done: true }])] }; expect(nextWork(item({ kg: 30, kgAt: Date.now() }))).toBeNull(); });
  it('warm-ups are never records', () => { const a = sess([{ kg: 50, reps: 5, done: true }], 1), b = sess([{ kg: 90, reps: 5, done: true, warm: true }, { kg: 40, reps: 5, done: true }], 2); expect(records(b, [a])).toHaveLength(0); });
  it('offers a higher max but does not change it', () => { setMax(item(), lb(100)); const x = sess([{ kg: lb(100), reps: 8, done: true }]); expect(maxOffers(x)).toHaveLength(1); expect(inLb(maxOf(item())!)).toBe(100); });
  it('logs a workout after the fact without inventing sets', () => { const p = { id: 'p', name: 'P', next: 0, days: [{ id: 'a', name: 'A', items: [item()] }, { id: 'b', name: 'B', items: [] }] }; S.value = { ...S.value, programs: [p], active: 'p' }; const x = logged({ plan: p, di: 0, name: '', start: Date.now() }); expect(x.items).toEqual([]); expect(minutesOf(x)).toBeUndefined(); finishWith(x); expect(S.value.programs[0].next).toBe(1); expect(logged({ plan: p, di: 0, name: '', start: 0, minutes: 40, asPlanned: true }).items[0].sets.every((s) => s.done)).toBe(true); });
  it('goes back and forth in a superset and rests after each round', () => { const mk = (ss?: string) => ({ name: 'a', rest: 60, reps: '8', ss, sets: [{ kg: 0, reps: 8, done: false }, { kg: 0, reps: 8, done: false }] }), l = [mk('g'), mk('g'), mk()]; l[0].sets[0].done = true; expect(afterSet(l, 0, 0)).toEqual({ next: 1, rest: 0 }); l[1].sets[0].done = true; expect(afterSet(l, 1, 0)).toEqual({ next: 0, rest: 60 }); l[0].sets[1].done = l[1].sets[1].done = true; expect(afterSet(l, 1, 1).next).toBe(2); });
});

describe('the plan builder', () => {
  const ALL: Gear[] = ['barbell', 'dumbbell', 'machine', 'cable', 'bar', 'bands', 'kettlebell', 'bodyweight'], gearBy = new Map(Object.values(PATTERNS).flatMap((p) => p.options.map((o) => [o.id, o] as const)));
  it('only offers exercises that exist', () => { for (const [k, p] of Object.entries(PATTERNS)) { expect(p.options.length, k).toBeGreaterThan(2); expect(new Set(p.options.map((o) => o.id)).size, k).toBe(p.options.length); for (const o of p.options) expect(ids.has(o.id), o.id).toBe(true); } });
  it('obeys every preference across many combinations', () => {
    let seed = 7, made = 0; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), some = <T,>(l: T[], p: number) => l.filter(() => rnd() < p);
    for (let n = 0; n < 1500; n++) {
      const never = some(ALL, 0.3), gear = ALL.filter((g) => !never.includes(g) && rnd() < 0.7), ban = some([...gearBy.keys()], 0.2), avoid = some(['shoulder', 'knee', 'back', 'wrist', 'elbow'] as Joint[], 0.2);
      const a: Ask = { style: Object.keys(STYLES)[Math.floor(rnd() * 6) % Object.keys(STYLES).length] as Style, days: 1 + Math.floor(rnd() * 7), minutes: [20, 30, 45, 60, 90][Math.floor(rnd() * 5)], gear, never, like: some(gear, 0.4), level: (1 + Math.floor(rnd() * 3)) as 1, focus: some(['chest', 'lats', 'glutes'], 0.3), avoid, ban, love: some([...gearBy.keys()], 0.05).filter((x) => !ban.includes(x)), split: SPLITS[Math.floor(rnd() * 5)][0], ...(rnd() < 0.5 ? { week: [1, 3, 5] } : {}) };
      const p = build(a, (id) => id); expect(p.days).toHaveLength(a.days);
      for (const d of p.days) { expect(new Set(d.items.map((i) => i.exId)).size).toBe(d.items.length); for (const i of d.items) { const o = gearBy.get(i.exId!)!; made++; expect(never).not.toContain(o.gear); expect(ban).not.toContain(o.id); expect(gear.includes(o.gear) || o.gear === 'bodyweight').toBe(true); expect((o.j ?? []).some((j) => avoid.includes(j))).toBe(false); } }
    }
    expect(made).toBeGreaterThan(5000);
  });
  const base: Ask = { style: 'hypertrophy', days: 3, minutes: 60, gear: ['barbell', 'dumbbell', 'machine', 'cable'], level: 2, focus: [], avoid: [] };
  it('puts preferred equipment and favorites first', () => { expect(options('hpush', { ...base, like: ['machine'] })[0].gear).toBe('machine'); expect(options('hpush', { ...base, like: ['machine'], love: ['Cable_Chest_Press'] })[0].id).toBe('Cable_Chest_Press'); });
  it('says so when a slot cannot be filled', () => { const p = build({ ...base, gear: [], never: ['bodyweight', 'bar', 'bands', 'barbell', 'dumbbell', 'machine', 'cable', 'kettlebell'] }, (x) => x); expect(p.days[0].items).toHaveLength(0); expect(p.days[0].gaps!.length).toBeGreaterThan(2); });
  it('gives a reason for every alternative', () => { const l = alternatives('hpush', base); expect(l.length).toBeGreaterThan(4); for (const x of l) expect(x.why).toMatch(/\w/); });
  it('uses the chosen weekdays from Monday on', () => { expect(build({ ...base, week: [0, 5, 2] }, (x) => x).days.map((d) => d.wd)).toEqual([[2], [5], [0]]); });
  it('makes the days someone designed', () => { const p = build({ ...base, days: 2, split: 'own', groups: [['chest', 'triceps'], ['quads']] }, (x) => x); expect(p.days[0].name).toBe('Chest and Triceps'); for (const i of p.days[1].items) expect(['squat', 'lunge', 'quadiso'].some((k) => PATTERNS[k].options.some((o) => o.id === i.exId))).toBe(true); });
  it('has templates that all produce a full week', () => { for (const t of TEMPLATES) { const p = build({ ...base, never: [], like: [], ...t.ask }, (x) => x); for (const d of p.days) expect(d.items.length, `${t.id} ${d.name}`).toBeGreaterThan(2); } });
});
