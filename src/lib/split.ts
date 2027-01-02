import { PATTERNS, type Gear, type Joint, type Option } from '../data/patterns';
import type { Program, PDay, PItem } from './types';
import { uid } from './util';
export type Style = 'hypertrophy' | 'strength' | 'calisthenics' | 'powerbuilding' | 'general' | 'fatloss';
export const STYLES: Record<Style, { name: string; line: string; main: [number, string, number]; iso: [number, string, number] }> = {
  hypertrophy: { name: 'Muscle size', line: 'Moderate weights, more sets', main: [3, '8-12', 90], iso: [3, '12-15', 60] },
  strength: { name: 'Strength', line: 'Heavy sets, long rests', main: [4, '3-6', 180], iso: [2, '8-10', 90] },
  powerbuilding: { name: 'Size and strength', line: 'One heavy lift, then volume', main: [4, '5-8', 150], iso: [3, '10-15', 60] },
  calisthenics: { name: 'Calisthenics', line: 'Your own body, a bar and a floor', main: [4, '5-12', 120], iso: [3, '10-15', 60] },
  general: { name: 'General fitness', line: 'A bit of everything', main: [3, '8-12', 75], iso: [2, '12-15', 45] },
  fatloss: { name: 'Keep muscle, lose fat', line: 'Short rests, full body', main: [3, '8-12', 60], iso: [2, '12-15', 40] },
};
export type SplitId = 'auto' | 'full' | 'ul' | 'ppl' | 'bro' | 'own';
/**
 * What the person asked for. `gear` is everything they can use, `like` the part of it they want most, `never` what must not appear.
 * `ban` and `love` are exercises. `week` holds weekdays (0 is Sunday); without it the plan runs in order, on any day.
 */
export interface Ask {
  style: Style; days: number; minutes: number; gear: Gear[]; level: 1 | 2 | 3; focus: string[]; avoid: Joint[];
  like?: Gear[]; never?: Gear[]; ban?: string[]; love?: string[]; week?: number[]; split?: SplitId; groups?: string[][]; set?: string;
}
const DAYS: Record<string, [string, string[]]> = {
  fa: ['Full body A', ['squat', 'hpush', 'hpull', 'hinge', 'side', 'triceps', 'abs', 'calf']],
  fb: ['Full body B', ['hinge', 'vpull', 'vpush', 'lunge', 'incline', 'biceps', 'rear', 'abs']],
  fc: ['Full body C', ['lunge', 'incline', 'hpull', 'glute', 'vpull', 'side', 'biceps', 'triceps']],
  ua: ['Upper A', ['hpush', 'hpull', 'vpush', 'vpull', 'side', 'triceps', 'biceps', 'rear']],
  ub: ['Upper B', ['vpull', 'incline', 'hpull', 'vpush', 'rear', 'biceps', 'triceps', 'fly']],
  la: ['Lower A', ['squat', 'hinge', 'lunge', 'hamiso', 'calf', 'abs', 'quadiso']],
  lb: ['Lower B', ['hinge', 'squat', 'glute', 'quadiso', 'hamiso', 'calf', 'abs']],
  push: ['Push', ['hpush', 'vpush', 'incline', 'side', 'triceps', 'fly', 'dip']],
  pull: ['Pull', ['vpull', 'hpull', 'rear', 'biceps', 'hinge', 'abs']],
  legs: ['Legs', ['squat', 'hinge', 'lunge', 'quadiso', 'hamiso', 'calf', 'abs']],
  chest: ['Chest', ['hpush', 'incline', 'fly', 'dip', 'triceps']],
  back: ['Back', ['vpull', 'hpull', 'rear', 'shrug', 'biceps']],
  delts: ['Shoulders', ['vpush', 'side', 'rear', 'shrug', 'abs']],
  arms: ['Arms', ['biceps', 'triceps', 'wrist', 'dip', 'abs']],
};
export const SPLITS: [SplitId, string, string][] = [['auto', 'Pick for me', 'Fits the number of days'], ['full', 'Full body', 'Everything, every time'], ['ul', 'Upper and lower', 'Two halves, in turns'], ['ppl', 'Push, pull, legs', 'Three kinds of day'], ['bro', 'One area a day', 'Chest, back, legs, shoulders, arms'], ['own', 'My own days', 'Choose the muscles for each day']];
/** Muscles to choose from when someone designs their own days, and the movements that train them. */
export const MUSCLES: [string, string, string[]][] = [['chest', 'Chest', ['hpush', 'incline', 'fly', 'dip']], ['back', 'Back', ['vpull', 'hpull']], ['shoulders', 'Shoulders', ['vpush', 'side', 'rear']], ['biceps', 'Biceps', ['biceps']], ['triceps', 'Triceps', ['triceps']], ['quads', 'Quads', ['squat', 'lunge', 'quadiso']], ['hams', 'Hamstrings', ['hinge', 'hamiso']], ['glutes', 'Glutes', ['glute']], ['calves', 'Calves', ['calf']], ['abs', 'Abs', ['abs']], ['traps', 'Traps', ['shrug']], ['forearms', 'Forearms', ['wrist']]];
const auto = (n: number): string[] => (({ 1: ['fa'], 2: ['fa', 'fb'], 3: ['fa', 'fb', 'fc'], 4: ['ua', 'la', 'ub', 'lb'], 5: ['ua', 'la', 'push', 'pull', 'legs'], 6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'], 7: ['push', 'pull', 'legs', 'push', 'pull', 'legs', 'fa'] }) as Record<number, string[]>)[n];
const CYCLE: Partial<Record<SplitId, string[]>> = { full: ['fa', 'fb', 'fc'], ul: ['ua', 'la', 'ub', 'lb'], ppl: ['push', 'pull', 'legs'], bro: ['chest', 'back', 'legs', 'delts', 'arms'] };
export const layout = (n: number, split: SplitId = 'auto'): string[] => { const c = CYCLE[split]; return c ? Array.from({ length: n }, (_, i) => c[i % c.length]) : auto(n); };
/** Name and movements of each day. */
function dayPlans(a: Ask): [string, string[]][] {
  if (a.split === 'own' && a.groups?.length) return Array.from({ length: a.days }, (_, i) => {
    const g = a.groups![i]?.length ? a.groups![i] : ['chest', 'back', 'quads'], m = g.map((k) => MUSCLES.find((x) => x[0] === k)!).filter(Boolean), pats: string[] = [];
    // Take one movement per muscle in turns, so every chosen muscle gets in before any gets a second one.
    for (let r = 0; r < 4; r++) for (const x of m) if (x[2][r]) pats.push(x[2][r]);
    const names = m.map((x) => x[1]); return [names.length > 3 ? `${names.slice(0, 3).join(', ')} and more` : names.join(' and ').replace(/ and (?=.* and )/g, ', '), pats];
  });
  const seen: Record<string, number> = {}; return layout(a.days, a.split).map((k) => { const n = (seen[k] = (seen[k] ?? 0) + 1); return [n > 1 ? `${DAYS[k][0]} ${n}` : DAYS[k][0], DAYS[k][1]]; });
}
const allowed = (o: Option, a: Ask) => !a.never?.includes(o.gear) && !a.ban?.includes(o.id) && (a.gear.includes(o.gear) || o.gear === 'bodyweight');
/** Every lift that fits the kit, level, sore joints and dislikes, best first. */
export function options(pattern: string, a: Ask): Option[] {
  const fits = PATTERNS[pattern].options.filter((o) => allowed(o, a) && (o.lvl ?? 1) <= a.level && !(o.j ?? []).some((j) => a.avoid.includes(j)));
  const body = (o: Option) => ['bodyweight', 'bar', 'bands'].includes(o.gear) ? 0 : 1, bar = (o: Option) => (o.gear === 'barbell' ? 0 : 1);
  return [...fits].sort((x, y) => want(y, a) - want(x, a) || (a.style === 'calisthenics' ? body(x) - body(y) : a.style === 'strength' || a.style === 'powerbuilding' ? bar(x) - bar(y) : body(y) - body(x)));
}
const want = (o: Option, a: Ask) => (a.love?.includes(o.id) ? 2 : 0) + (a.like?.includes(o.gear) ? 1 : 0);
export const patternOf = (id?: string) => Object.keys(PATTERNS).find((p) => PATTERNS[p].options.some((o) => o.id === id));
const GEAR_NAME: Record<Gear, string> = { barbell: 'a barbell', dumbbell: 'dumbbells', machine: 'a machine', cable: 'cables', bodyweight: 'your body', bar: 'a pull-up bar', bands: 'bands', kettlebell: 'a kettlebell' };
/** Other lifts for the same job, each with the reason it is offered. */
export function alternatives(pattern: string, a: Ask, skip: string[] = []): { id: string; why: string }[] {
  return options(pattern, a).filter((o) => !skip.includes(o.id)).map((o) => ({ id: o.id, why: a.love?.includes(o.id) ? 'One of your favorites' : `${a.like?.includes(o.gear) ? 'You like training with' : 'Uses'} ${GEAR_NAME[o.gear]}${o.iso ? ', works one muscle' : ''}${!o.j?.length && PATTERNS[pattern].options.some((x) => x.j?.length) ? ', easier on the joints' : ''}` }));
}
const SPREAD: Record<number, number[]> = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 0] };
export const spread = (n: number) => SPREAD[n] ?? SPREAD[3];
const monday = (d: number) => (d + 6) % 7;
export function build(a: Ask, nameOf: (id: string) => string): Program {
  const st = STYLES[a.style], usedWeek: Record<string, number> = {}, week = a.week?.length ? [...a.week].sort((x, y) => monday(x) - monday(y)) : null;
  const days = dayPlans(a).map(([name, pats], di): PDay => {
    let order = [...pats];
    // Muscles you care about move up the list so a short session does not cut them.
    const hot = (p: string) => a.focus.includes(PATTERNS[p].muscle);
    if (a.split !== 'own') for (const p of Object.keys(PATTERNS)) if (hot(p) && !order.includes(p) && PATTERNS[p].options[0].iso && !/^(Push|Pull|Legs)/.test(name)) order.push(p);
    order = [...order.slice(0, 2), ...order.slice(2).sort((x, y) => Number(hot(y)) - Number(hot(x)))];
    const items: PItem[] = [], gaps: string[] = []; let mins = 6;
    for (const p of order) {
      const opts = options(p, a).filter((o) => !items.some((i) => i.exId === o.id));
      if (!opts.length) { if (mins < a.minutes - 5) gaps.push(p); continue; }
      // Alternate between the two best over the week, unless one of them is clearly preferred.
      const seen = usedWeek[p] ?? 0, tied = opts.filter((o) => want(o, a) === want(opts[0], a)).slice(0, 2), o = tied[seen % tied.length], first = items.length === 0;
      const [sets, reps, rest] = o.iso ? st.iso : a.style === 'powerbuilding' && !first ? [3, '8-12', 90] as [number, string, number] : st.main;
      const n = sets + (hot(p) ? 1 : 0), cost = n * (0.7 + rest / 60);
      if (mins + cost > a.minutes + 3 && items.length >= 3) continue;
      mins += cost; usedWeek[p] = seen + 1;
      items.push({ exId: o.id, name: nameOf(o.id), sets: n, reps: o.timed ? '30-60s' : reps, rest, kg: 0, section: 'main', target: PATTERNS[p].label });
    }
    return { id: uid(), name, items, ...(gaps.length ? { gaps } : {}), ...(week?.[di] != null ? { wd: [week[di]] } : {}) };
  });
  return { id: uid(), name: `${st.name}, ${a.days} day${a.days > 1 ? 's' : ''}`, style: a.style, days, next: 0, about: `${a.minutes} minutes a session` };
}
/** Ready-made starting points. Each is only a set of answers, so the person's own dislikes still apply. */
const GYM: Gear[] = ['barbell', 'dumbbell', 'machine', 'cable', 'bar'];
export const TEMPLATES: { id: string; name: string; line: string; ask: Partial<Ask> }[] = [
  { id: 'start', name: 'First weeks in the gym', line: '3 full body days, mostly machines', ask: { style: 'general', days: 3, minutes: 45, gear: ['machine', 'cable', 'dumbbell'], like: ['machine'], level: 1, split: 'full', set: 'straight' } },
  { id: 'max', name: 'Muscle with warm-ups and max', line: '4 days, weights worked out from your max', ask: { style: 'hypertrophy', days: 4, minutes: 60, gear: GYM, like: [], level: 2, split: 'ul', set: 'warmmax' } },
  { id: 'ppl', name: 'Push, pull, legs', line: '6 days, plenty of volume', ask: { style: 'hypertrophy', days: 6, minutes: 60, gear: GYM, like: [], level: 2, split: 'ppl', set: 'straight' } },
  { id: 'five', name: 'Strong with 5 by 5', line: '3 days of heavy barbell work', ask: { style: 'strength', days: 3, minutes: 60, gear: ['barbell', 'bar', 'dumbbell'], like: ['barbell'], level: 2, split: 'full', set: '5x5' } },
  { id: 'db', name: 'Dumbbells at home', line: '3 days with one pair of dumbbells', ask: { style: 'hypertrophy', days: 3, minutes: 45, gear: ['dumbbell'], like: ['dumbbell'], level: 1, split: 'full', set: 'straight' } },
  { id: 'machines', name: 'Machines only', line: '4 days, no free weights', ask: { style: 'hypertrophy', days: 4, minutes: 60, gear: ['machine', 'cable'], like: ['machine'], never: ['barbell', 'dumbbell', 'kettlebell', 'bands', 'bar', 'bodyweight'], level: 1, split: 'ul', set: 'straight' } },
  { id: 'body', name: 'No equipment', line: '3 days, a floor and maybe a bar', ask: { style: 'calisthenics', days: 3, minutes: 45, gear: ['bodyweight', 'bar'], like: ['bodyweight'], level: 1, split: 'full', set: 'straight' } },
  { id: 'short', name: 'Busy week', line: '2 days, 30 minutes', ask: { style: 'general', days: 2, minutes: 30, gear: GYM, like: [], level: 1, split: 'full', set: 'straight' } },
];

/* ---------- progression ---------- */
export const e1rm = (kg: number, reps: number) => (reps <= 0 ? 0 : reps === 1 ? kg : kg * (1 + Math.min(reps, 12) / 30));
export const repRange = (r: string): [number, number] => { const m = r.match(/\d+/g)?.map(Number) ?? [8]; return [m[0], /-/.test(r) ? m[1] ?? m[0] : m[0]]; };
/** Double progression: fill the rep range at a weight, then add the smallest useful jump. */
export function suggest(last: { kg: number; reps: number }[], reps: string, isUS: boolean, assist = false): { kg: number; why: string; dir: 1 | 0 | -1 } | null {
  const w = last.filter((s) => s.kg > 0 && s.reps > 0); if (!w.length) return null;
  const [lo, hi] = repRange(reps), top = assist ? Math.min(...w.map((s) => s.kg)) : Math.max(...w.map((s) => s.kg)), at = w.filter((s) => Math.abs(s.kg - top) < 0.01), step = (isUS ? 2.5 / 2.2046 : 1.25) * (top > 40 ? 2 : 1), s = assist ? -1 : 1;
  if (at.every((x) => x.reps >= hi)) return { kg: top + s * step, dir: 1, why: `You hit ${hi} on every set, so ${assist ? 'use a little less help' : 'go up a little'}.` };
  if (at.every((x) => x.reps < lo)) return { kg: Math.max(0, top - s * Math.max(step, top * 0.07)), dir: -1, why: `Last time fell short of ${lo} reps. Ease off and rebuild.` };
  return { kg: top, dir: 0, why: `Same weight. Aim for ${hi} reps on each set.` };
}
