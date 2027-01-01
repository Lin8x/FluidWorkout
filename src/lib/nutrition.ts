import type { Profile, Targets, State } from './types';
import { clamp, dateOf, dayOf, avg, addDays } from './util';

export const ACTIVITY: [number, string, string][] = [
  [1.25, 'Mostly sitting', 'Desk work, little walking'], [1.45, 'Lightly active', 'On your feet some, 1 to 3 workouts a week'],
  [1.6, 'Active', 'Moving most of the day, 3 to 5 workouts'], [1.8, 'Very active', 'Physical job or daily hard training']];
export const ageOf = (birth: string, on = new Date()) => { const b = dateOf(birth); let a = on.getFullYear() - b.getFullYear(); if (on.getMonth() < b.getMonth() || (on.getMonth() === b.getMonth() && on.getDate() < b.getDate())) a--; return a; };
export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;

/** Mifflin-St Jeor, or Katch-McArdle when body fat is known. */
export function bmr(p: Profile, kg: number) {
  if (p.bodyFat && p.bodyFat > 3 && p.bodyFat < 60) return 370 + 21.6 * kg * (1 - p.bodyFat / 100);
  const s = p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78;
  return 10 * kg + 6.25 * p.heightCm - 5 * ageOf(p.birth) + s;
}
export interface Plan { bmr: number; tdee: number; low: number; high: number; targets: Targets; rate: number; notes: string[]; perWeek: number }

/** Daily targets. Deliberately conservative: pace is capped and intake has a floor. */
export function planFor(p: Profile, kg: number): Plan {
  const b = bmr(p, kg), tdee = b * p.activity, notes: string[] = [], age = ageOf(p.birth), cm = p.heightCm;
  let goal = p.goal, rate = Math.abs(p.rate);
  if (age < 18 && goal !== 'maintain') { goal = 'maintain'; notes.push('You are under 18, so this stays at maintenance. A doctor or dietitian can set a goal that leaves room for growth.'); }
  if (p.pregnant && goal !== 'maintain') { goal = 'maintain'; notes.push('While pregnant or breastfeeding, targets stay at maintenance or above. Please ask your care team for yours.'); }
  if (goal === 'lose' && bmi(kg, cm) < 18.5) { goal = 'maintain'; notes.push('Your weight is already below the healthy range for your height, so the plan does not cut calories.'); }
  const cap = goal === 'lose' ? kg * 0.01 : kg * 0.005;
  if ((goal === 'lose' || goal === 'gain') && rate > cap) { rate = cap; notes.push(`Pace is capped at ${goal === 'lose' ? 'about 1%' : 'about 0.5%'} of body weight a week.`); }
  let delta = goal === 'lose' ? -rate * 1100 : goal === 'gain' ? rate * 1100 : goal === 'recomp' ? -tdee * 0.08 : 0;
  const floor = p.sex === 'male' ? 1500 : p.sex === 'female' ? 1200 : 1350;
  let kcal = tdee + delta;
  if (kcal < floor) { kcal = floor; notes.push(`Kept at a minimum of ${floor.toLocaleString()} calories. Going lower is something to do with a doctor.`); }
  kcal = Math.round(kcal / 10) * 10; delta = kcal - tdee;
  // Protein by lean-ish weight so it stays sensible at higher body weights.
  const ref = Math.min(kg, 27 * (cm / 100) ** 2);
  const pr = Math.round(ref * (goal === 'lose' || goal === 'recomp' ? 2 : goal === 'gain' ? 1.8 : 1.6));
  const f = Math.round(Math.max(ref * 0.7, (kcal * 0.27) / 9));
  const c = Math.max(50, Math.round((kcal - pr * 4 - f * 9) / 4));
  return { bmr: Math.round(b), tdee: Math.round(tdee), low: Math.round(tdee * 0.9), high: Math.round(tdee * 1.1), targets: { kcal, p: pr, c, f }, rate: goal === 'lose' || goal === 'gain' ? rate : 0, notes, perWeek: delta * 7 / 7700 };
}

/** What the scale and the diary say you really burn: average intake minus the energy in the weight trend. */
export function learnedBurn(s: State, today = dayOf()): { kcal: number; days: number } | null {
  const from = addDays(today, -28), by: Record<string, number> = {};
  for (const e of s.log) if (e.day >= from && e.day < today) by[e.day] = (by[e.day] ?? 0) + e.n.kcal;
  const full = Object.values(by).filter((k) => k > 800), w = s.weights.filter((x) => x.day >= from);
  if (full.length < 10 || w.length < 5) return null;
  const xs = w.map((x) => dateOf(x.day).getTime() / 864e5), ys = w.map((x) => x.kg), mx = avg(xs), my = avg(ys);
  if (xs[xs.length - 1] - xs[0] < 10) return null;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / (xs.reduce((a, x) => a + (x - mx) ** 2, 0) || 1);
  const k = avg(full) - slope * 7700;
  return k > 1000 && k < 6000 ? { kcal: Math.round(k / 10) * 10, days: full.length } : null;
}
/** Smoothed weight (exponential, tolerant of gaps). */
export function trend(ws: { day: string; kg: number }[]) { let t = ws[0]?.kg ?? 0, prev = ws[0]?.day; return ws.map((w) => { const gap = Math.max(1, (dateOf(w.day).getTime() - dateOf(prev).getTime()) / 864e5); t += (w.kg - t) * (1 - 0.87 ** gap); prev = w.day; return { day: w.day, kg: t }; }); }

/** Walking and running energy from speed (ACSM equations), net of resting. */
export function moveKcal(m: number, minutes: number, kg: number, kind: 'walk' | 'run' | 'ride') {
  if (minutes <= 0 || m <= 0) return 0;
  if (kind === 'ride') return Math.round(clamp((m / 1000 / (minutes / 60)) * 0.42, 2.5, 14) * kg * (minutes / 60));
  const v = m / minutes; return Math.round(((v * (kind === 'run' ? 0.2 : 0.1)) * minutes * kg) / 1000 * 5);
}
export const liftKcal = (minutes: number, kg: number) => Math.round(4 * kg * (minutes / 60));
export const score = (n: { p: number; kcal: number; fib?: number | null; sug?: number | null; sat?: number | null; na?: number | null }) => {
  if (n.kcal < 15) return 7; const k = 100 / n.kcal;
  return Math.round(clamp(5 + Math.min(3, n.p * k * 0.35) + Math.min(2.5, (n.fib ?? 0) * k * 0.9) - Math.min(2.5, (n.sug ?? 0) * k * 0.14) - Math.min(2, (n.sat ?? 0) * k * 0.45) - Math.min(1.5, (n.na ?? 0) * k * 0.0035), 1, 10));
};
