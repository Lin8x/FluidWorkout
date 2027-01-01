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
export interface Ask { style: Style; days: number; minutes: number; gear: Gear[]; level: 1 | 2 | 3; focus: string[]; avoid: Joint[] }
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
};
export const layout = (n: number): string[] => (({ 1: ['fa'], 2: ['fa', 'fb'], 3: ['fa', 'fb', 'fc'], 4: ['ua', 'la', 'ub', 'lb'], 5: ['ua', 'la', 'push', 'pull', 'legs'], 6: ['push', 'pull', 'legs', 'push', 'pull', 'legs'] }) as Record<number, string[]>)[n];
/** Every lift that fits the kit, level and sore joints, best first. */
export function options(pattern: string, a: Ask): Option[] {
  const fits = PATTERNS[pattern].options.filter((o) => (a.gear.includes(o.gear) || o.gear === 'bodyweight') && (o.lvl ?? 1) <= a.level && !(o.j ?? []).some((j) => a.avoid.includes(j)));
  const body = (o: Option) => ['bodyweight', 'bar', 'bands'].includes(o.gear) ? 0 : 1, bar = (o: Option) => (o.gear === 'barbell' ? 0 : 1);
  return [...fits].sort((x, y) => (a.style === 'calisthenics' ? body(x) - body(y) : a.style === 'strength' || a.style === 'powerbuilding' ? bar(x) - bar(y) : body(y) - body(x)));
}
export function build(a: Ask, nameOf: (id: string) => string): Program {
  const st = STYLES[a.style], usedWeek: Record<string, number> = {};
  const days = layout(a.days).map((k, di): PDay => {
    const [title, pats] = DAYS[k]; let order = [...pats];
    // Muscles you care about move up the list so a short session does not cut them.
    const hot = (p: string) => a.focus.includes(PATTERNS[p].muscle);
    for (const p of Object.keys(PATTERNS)) if (hot(p) && !order.includes(p) && PATTERNS[p].options[0].iso && !['push', 'pull', 'legs'].includes(k)) order.push(p);
    order = [...order.slice(0, 2), ...order.slice(2).sort((x, y) => Number(hot(y)) - Number(hot(x)))];
    const items: PItem[] = []; let mins = 6;
    for (const p of order) {
      const opts = options(p, a).filter((o) => !items.some((i) => i.exId === o.id)); if (!opts.length) continue;
      const seen = usedWeek[p] ?? 0, o = opts[seen % Math.min(opts.length, 2)], first = items.length === 0;
      const [sets, reps, rest] = o.iso ? st.iso : a.style === 'powerbuilding' && !first ? [3, '8-12', 90] as [number, string, number] : st.main;
      const n = sets + (hot(p) ? 1 : 0), cost = n * (0.7 + rest / 60);
      if (mins + cost > a.minutes + 3 && items.length >= 3) continue;
      mins += cost; usedWeek[p] = seen + 1;
      items.push({ exId: o.id, name: nameOf(o.id), sets: n, reps: o.timed ? '30-60s' : reps, rest, kg: 0, section: 'main', target: PATTERNS[p].label });
    }
    return { id: uid(), name: a.days === 6 && di > 2 ? title + ' 2' : title, items };
  });
  return { id: uid(), name: `${st.name}, ${a.days} day${a.days > 1 ? 's' : ''}`, style: a.style, days, next: 0, about: `${a.minutes} minutes a session` };
}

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
