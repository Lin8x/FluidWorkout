import { S, blank } from '../src/lib/store';
import type { Entry, Meal, Night, Session, State, Walk } from '../src/lib/types';
import { commons, entryOf } from '../src/lib/foods';
import { addDays, dateOf, dayOf } from '../src/lib/util';
import { liftKcal, moveKcal } from '../src/lib/nutrition';
import { repRange, build } from '../src/lib/split';
import { nameOf, loadExercises } from '../src/lib/exercises';
/** Made-up days for screenshots and interface tests. Only in builds made with SAMPLE=1, never in the app. */
export async function sample() {
  await loadExercises(); let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), t0 = dayOf(), b = blank(), keep = S.value;
  const M: [Meal, number, [string, number][]][][] = [
    [['breakfast', 8, [['Oats, dry', 60], ['2% milk', 240], ['Banana', 118], ['Peanut butter', 16]]], ['lunch', 12.6, [['Chicken breast, cooked', 170], ['White rice, cooked', 200], ['Broccoli, cooked', 120], ['Olive oil', 9]]], ['snack', 16, [['Greek yogurt, nonfat', 170], ['Blueberries', 75]]], ['dinner', 19.2, [['Salmon, cooked', 160], ['Potato, baked', 220], ['Asparagus, cooked', 120]]]],
    [['breakfast', 8.4, [['Egg, whole', 150], ['Avocado', 70], ['Orange', 131]]], ['lunch', 13, [['Black beans', 130], ['White rice, cooked', 180], ['Salsa', 60], ['Chicken breast, cooked', 140]]], ['snack', 15.5, [['Apple', 182], ['Almonds', 28]]], ['dinner', 18.8, [['Ground beef, cooked', 150], ['Sweet potato', 180], ['Lettuce, romaine', 70]]]],
    [['breakfast', 9.3, [['Greek yogurt, nonfat', 200], ['Honey', 14], ['Banana', 118]]], ['lunch', 13.4, [['Pizza, cheese', 214]]], ['snack', 17, [['Almonds', 25]]], ['dinner', 20.8, [['Chicken breast, cooked', 180], ['White rice, cooked', 190], ['Broccoli, cooked', 100]]]]];
  const find = (n: string) => commons.value.find((f) => f.name === n) ?? commons.value.find((f) => f.name.startsWith(n.split(',')[0])), log: Entry[] = [], weights: State['weights'] = [], nights: Night[] = [], sessions: Session[] = [], walks: Walk[] = [], steps: State['steps'] = {}, water: State['water'] = {};
  const programs = keep.programs.length ? structuredClone(keep.programs) : [build({ style: 'hypertrophy', days: 3, minutes: 60, gear: ['barbell', 'dumbbell', 'machine', 'cable', 'bar'], level: 2, focus: [], avoid: [] }, nameOf)], P = programs.find((p) => p.id === keep.active) ?? programs[0]; let wi = 0, kg = 84.6, hour = new Date().getHours() + new Date().getMinutes() / 60;
  for (let i = 41; i >= 0; i--) {
    const d = addDays(t0, -i), at = (h: number) => +dateOf(d) + (h - 12) * 36e5, plan = M[Math.floor(rnd() * 3)], k = 0.9 + rnd() * 0.28;
    for (const [meal, h, fs] of plan) { if (!i && h > Math.max(13.5, Math.min(hour, 17.5))) continue; fs.forEach(([n, g], j) => { const f = find(n); if (!f) return; const gr = Math.round(g * k); log.push({ id: `s${i}${meal}${j}`, ...entryOf(f, gr, { label: 'g', g: 1 }, d, meal, at(h + rnd() * 0.4)) }); }); }
    kg -= 0.055; if (rnd() < 0.72 || !i) weights.push({ day: d, kg: Math.round((kg + (rnd() - 0.5) * 1.1) * 10) / 10 });
    const late = plan === M[2] ? 0.6 : 0, s = at(-1 + late + rnd() * 0.8), e = at(6.6 + rnd() * 0.8), m = (e - s) / 6e4; nights.push({ id: 's' + i, start: s, end: e, deep: m * 0.17, rem: m * 0.22, awake: m * 0.06, light: m * 0.55, src: 'Sample' });
    steps[d] = { n: Math.round((i ? 5200 + rnd() * 6200 : 5480)), src: 'Sample' }; water[d] = Math.round(4 + rnd() * 6) * 237; if (!i) water[d] = 237 * 4;
    if (i && [1, 3, 5].includes(dateOf(d).getDay())) { const di = wi++ % P.days.length, st = at(17.6), mins = 52 + Math.round(rnd() * 14); sessions.push({ id: 'sw' + i, start: st, end: st + mins * 6e4, name: P.days[di].name, programId: P.id, dayIdx: di, kcal: liftKcal(mins, kg), items: P.days[di].items.map((x) => { const [lo, hi] = repRange(x.reps), base = (x.kg || (/curl|raise|fly|extension|pull-apart|rotation/i.test(x.name) ? 9 : 32)) * (0.86 + 0.14 * (1 - i / 41)); return { exId: x.exId, name: x.name, rest: x.rest, reps: x.reps, section: x.section, target: x.target, assist: x.assist, sets: Array.from({ length: x.sets }, () => ({ kg: x.section === 'cardio' || x.section === 'warm' ? 0 : Math.round(base / 1.134) * 1.134, reps: x.section === 'cardio' ? 1 : Math.min(hi, lo + Math.floor(rnd() * 3)), done: true, ...(x.section === 'warm' ? { warm: true } : {}) })) }; }) }); }
    if (i && dateOf(d).getDay() === 6) { const m = 3100 + rnd() * 1500; walks.push({ id: 'sk' + i, start: at(10), end: at(10) + m / 84 * 6e4, m: Math.round(m), steps: Math.round(m / 0.74), kcal: moveKcal(m, m / 84, kg, 'walk'), path: Array.from({ length: 40 }, (_, q) => [Math.sin(q / 6.3) * 0.004 + Math.sin(q / 2) * 0.0005, Math.cos(q / 6.3) * 0.005 + Math.cos(q / 3) * 0.0004] as [number, number]), kind: 'walk' }); }
  }
  P.next = wi % P.days.length;
  S.value = { ...b, onboarded: true, buddy: keep.buddy, profile: { ...keep.profile, kg, heightCm: 180, birth: '1998-05-01', targetKg: 79 }, log, weights, nights, sessions, walks, steps, water, programs, active: P.id, labs: [{ id: 'sl', day: addDays(t0, -20), name: 'Sample', rows: [{ key: 'ldl', label: 'LDL cholesterol', value: 112, unit: 'mg/dL', lo: 0, hi: 99 }, { key: 'hdl', label: 'HDL cholesterol', value: 54, unit: 'mg/dL' }, { key: 'a1c', label: 'Hemoglobin A1c', value: 5.3, unit: '%' }, { key: 'vitd', label: 'Vitamin D', value: 26, unit: 'ng/mL', lo: 30, hi: 100 }] }], theme: keep.theme };
}
