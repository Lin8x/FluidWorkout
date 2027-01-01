import { S, entries, total, targetsOn, byDay, kgNow, plan, stepsOn, budget, carbs } from './store';
import { addDays, avg, dayOf, sum, weekOf, dur, wt, wu } from './util';
import { score, learnedBurn, trend } from './nutrition';
import { nightOn, asleep } from './health';
import { exById, GROUPS, volume } from './exercises';
import type { Entry, Recipe, Food, Nutri } from './types';
import { commons } from './foods';
import { add, zero, scale } from './store';

export const doneSets = (items: { exId?: string; sets: { done: boolean; warm?: boolean }[] }[]) => items.map((i) => ({ exId: i.exId, sets: i.sets.filter((s) => s.done && !s.warm).length }));
export const weekVolume = (day: string) => { const w = weekOf(day); return volume(S.value.sessions.filter((s) => s.end && w.includes(dayOf(s.start))).flatMap((s) => doneSets(s.items))); };
export const programVolume = (id?: string) => { const p = S.value.programs.find((x) => x.id === id); return p ? volume(p.days.flatMap((d) => d.items.filter((i) => i.section !== 'warm'))) : {}; };
/** Hours since each muscle was last trained. */
export function freshness(): Record<string, number> { const out: Record<string, number> = {}; for (const s of S.value.sessions) { if (!s.end) continue; const h = (Date.now() - s.end) / 36e5; for (const i of s.items) if (i.sets.some((x) => x.done && !x.warm)) for (const m of exById(i.exId)?.primary ?? []) out[m] = Math.min(out[m] ?? 1e9, h); } return out; }

export function recipeNutri(r: Recipe): Nutri | null {
  const find = (n: string): Food | undefined => r.foods?.find((f) => f.name === n) ?? commons.value.find((f) => f.name === n); let t = zero();
  for (const [n, g] of r.parts) { const f = find(n); if (!f) return null; t = add(t, scale(f.per, g / 100)); } return scale(t, 1 / r.serves);
}
export interface Tip { id: string; title: string; body: string; go?: string }
/** Suggestions drawn only from what has been logged. Never scolding, at most a few. */
export function tips(d: string): Tip[] {
  const out: Tip[] = [], s = S.value, e = entries(d), t = total(e), g = targetsOn(d), hour = new Date().getHours(), isToday = d === dayOf();
  const n = nightOn(d), left = budget(d) - t.kcal;
  if (isToday && e.length && hour >= 15 && g.p - t.p > 25 && left > 200) out.push({ id: 'protein', title: `${Math.round(g.p - t.p)} g of protein to go`, body: 'Greek yogurt, chicken, tuna or tofu would cover a good part of it.', go: 'add' });
  if (n && asleep(n) < 360) out.push({ id: 'sleep', title: `Short night: ${dur(asleep(n))}`, body: 'If you train today, keep a rep or two in reserve. An early night helps more than another coffee.', go: 'sleep' });
  const p = s.programs.find((x) => x.id === s.active), last = s.sessions.filter((x) => x.end).sort((a, b) => b.start - a.start)[0];
  if (p && isToday && !s.sessions.some((x) => x.end && dayOf(x.start) === d)) { const gap = last ? (Date.now() - last.end!) / 864e5 : 99; if (gap > 1.5) out.push({ id: 'train', title: `Next up: ${p.days[p.next % p.days.length].name}`, body: last ? `Your last workout was ${Math.round(gap)} days ago.` : 'Your first workout is ready.', go: 'train' }); }
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(d, -i - 1)).filter((x) => byDay.value.has(x));
  if (last7.length >= 4) { const fib = avg(last7.map((x) => total(entries(x)).fib ?? 0)); if (fib < 20) out.push({ id: 'fiber', title: `Fiber averages ${Math.round(fib)} g`, body: 'Most adults do well with 25 to 38 g. Beans, berries and oats are easy wins.', go: 'analysis' }); }
  const l = learnedBurn(s); if (l && Math.abs(l.kcal - plan.value.tdee) > 150) out.push({ id: 'burn', title: `You seem to burn about ${l.kcal.toLocaleString()} a day`, body: `That is from ${l.days} days of food and weight, compared with the ${plan.value.tdee.toLocaleString()} estimate.`, go: 'goals' });
  if (isToday && stepsOn(d) > 0 && stepsOn(d) < s.goals.steps * 0.5 && hour >= 17) out.push({ id: 'steps', title: 'A short walk would do nicely', body: `You are at ${stepsOn(d).toLocaleString()} of ${s.goals.steps.toLocaleString()} steps.`, go: 'walk' });
  return out.slice(0, 3);
}
export interface Ranked { name: string; n: number; kcal: number; score: number; why: string }
export function foodAnalysis(days = 30): { best: Ranked[]; worst: Ranked[] } {
  const from = addDays(dayOf(), -days), m = new Map<string, Entry[]>(); for (const e of S.value.log) if (e.day >= from && e.n.kcal >= 20) m.set(e.name, [...(m.get(e.name) ?? []), e]);
  const all = [...m].map(([name, es]): Ranked => { const t = total(es), k = 100 / t.kcal, oil = t.f * 9 * k > 80 && (t.sat ?? 0) * 9 * k < 22, sc = Math.min(10, score(t) + (oil ? 3 : 0)); const good = [t.p * k > 8 ? 'protein' : '', (t.fib ?? 0) * k > 2.5 ? 'fiber' : ''].filter(Boolean), bad = [(t.sug ?? 0) * k > 10 ? 'sugar' : '', (t.sat ?? 0) * k > 3 ? 'saturated fat' : '', (t.na ?? 0) * k > 250 ? 'sodium' : ''].filter(Boolean); return { name, n: es.length, kcal: Math.round(t.kcal / es.length), score: sc, why: oil ? 'Mostly unsaturated fat' : sc >= 6 ? (good.length ? 'High in ' + good.join(' and ') : 'Light and simple') : bad.length ? 'High in ' + bad.join(' and ') : 'Not much protein or fiber' }; });
  return { best: all.filter((x) => x.score >= 6).sort((a, b) => b.score - a.score || b.n - a.n).slice(0, 5), worst: all.filter((x) => x.score <= 4).sort((a, b) => a.score - b.score || b.n - a.n).slice(0, 5) };
}
/** What tends to happen around meals, from timestamps. Describes, never claims cause. */
export function timing(): string[] {
  const s = S.value, out: string[] = [], days = [...byDay.value.keys()].sort().slice(-30);
  const late = days.map((d) => ({ d, last: Math.max(...entries(d).map((e) => new Date(e.t).getHours() + new Date(e.t).getMinutes() / 60)) })); const pair = late.map((x) => ({ late: x.last >= 21, n: nightOn(addDays(x.d, 1)) })).filter((x) => x.n); const a = pair.filter((x) => x.late), b = pair.filter((x) => !x.late);
  if (a.length >= 3 && b.length >= 3) { const d = avg(b.map((x) => asleep(x.n!))) - avg(a.map((x) => asleep(x.n!))); if (Math.abs(d) >= 15) out.push(`On nights you ate after 9 PM you slept ${dur(Math.abs(d))} ${d > 0 ? 'less' : 'more'} on average.`); }
  const wo = s.sessions.filter((x) => x.end).slice(-20).map((x) => { const pre = entries(dayOf(x.start)).some((e) => e.t < x.start && x.start - e.t < 3 * 36e5 && e.n.c >= 20); return { pre, reps: sum(x.items.flatMap((i) => i.sets.filter((q) => q.done && !q.warm).map((q) => q.kg * q.reps))) }; }); const f = wo.filter((x) => x.pre), u = wo.filter((x) => !x.pre);
  if (f.length >= 3 && u.length >= 3) { const r = avg(f.map((x) => x.reps)) / (avg(u.map((x) => x.reps)) || 1) - 1; if (Math.abs(r) > 0.05) out.push(`Workouts with carbs in the three hours before moved ${Math.round(Math.abs(r) * 100)}% ${r > 0 ? 'more' : 'less'} total weight.`); }
  return out;
}
export function digest(d: string) {
  const days = weekOf(d), prev = weekOf(addDays(d, -7)), s = S.value, lg = (ds: string[]) => ds.filter((x) => byDay.value.has(x)), A = lg(days), P = lg(prev);
  const k = (ds: string[]) => avg(ds.map((x) => total(entries(x)).kcal)), pr = (ds: string[]) => avg(ds.map((x) => total(entries(x)).p)); const sess = (ds: string[]) => s.sessions.filter((x) => x.end && ds.includes(dayOf(x.start)));
  const tr = trend(s.weights), at = (x: string) => tr.filter((t) => t.day <= x).slice(-1)[0]?.kg, w0 = at(addDays(days[0], -1)), w1 = tr.some((t) => days.includes(t.day)) ? at(days[6]) : undefined, sl = (ds: string[]) => { const a = ds.map(nightOn).filter(Boolean).map((n) => asleep(n!)); return a.length ? avg(a) : 0; };
  return { days, logged: A.length, kcal: k(A), prevKcal: P.length ? k(P) : 0, p: pr(A), target: avg(days.map((x) => targetsOn(x).kcal)), pTarget: avg(days.map((x) => targetsOn(x).p)), workouts: sess(days).length, prevWorkouts: sess(prev).length, lifted: sum(sess(days).flatMap((x) => x.items.flatMap((i) => i.assist ? [] : i.sets.filter((q) => q.done && !q.warm).map((q) => q.kg * q.reps)))), sleep: sl(days), prevSleep: sl(prev), steps: avg(days.map(stepsOn).filter((n) => n > 0)), dKg: w0 != null && w1 != null ? w1 - w0 : null, volume: weekVolume(d) };
}
/** What the buddy says, picked from the day so far. */
export function buddyLine(d: string): { text: string; mood: 'happy' | 'sleepy' | 'proud' | 'hungry' | 'strong' | 'calm' } {
  const s = S.value, e = entries(d), t = total(e), b = budget(d), h = new Date().getHours(), nm = s.profile.name ? `, ${s.profile.name}` : '', isToday = d === dayOf();
  if (s.live) return { text: 'You have a workout in progress. I kept your place.', mood: 'strong' };
  if (!isToday) return { text: e.length ? `${Math.round(t.kcal).toLocaleString()} calories logged that day.` : 'Nothing logged that day. You can still add it.', mood: 'calm' };
  if (s.sessions.some((x) => x.end && dayOf(x.start) === d)) return { text: 'Workout done. I felt that one too.', mood: 'strong' };
  if (h >= 23 || h < 5) return { text: 'It is late. Sleep is training too.', mood: 'sleepy' };
  if (!e.length) return { text: h < 11 ? `Morning${nm}. What is for breakfast?` : `Hi${nm}. Tell me what you have eaten so far.`, mood: 'hungry' };
  if (t.kcal > b * 1.05) return { text: 'A bit over today. One day does not change much.', mood: 'calm' };
  if (t.p >= targetsOn(d).p) return { text: 'Protein goal reached. Nicely done.', mood: 'proud' };
  return { text: h < 15 ? 'Good start. Keep going at your pace.' : `${Math.max(0, Math.round(b - t.kcal)).toLocaleString()} calories left for the evening.`, mood: 'happy' };
}
export { carbs, kgNow, GROUPS, wt, wu };
