import { signal } from '@preact/signals';
import local from '../data/local-images.json';
import { S } from './store';
import { preview } from './platform';
export interface Ex { id: string; name: string; equipment: string; cat: string; level: string; compound: boolean; primary: string[]; secondary: string[]; steps: string[]; mine?: boolean }
export const exercises = signal<Ex[]>([]);
const map = new Map<string, Ex>(); let loading: Promise<void> | undefined;
export const loadExercises = () => (loading ??= (async () => {
  const d: any[] = await (await fetch('exercises.json')).json();
  const L: any = { b: 'Beginner', i: 'Intermediate', e: 'Advanced' };
  const a = d.map((r): Ex => ({ id: r[0], name: r[1], equipment: r[2] === 'body only' ? 'bodyweight' : r[2] === 'e-z curl bar' ? 'EZ bar' : r[2] ?? 'other', cat: r[3], level: L[r[4]], compound: r[5] === 'c', primary: r[6], secondary: r[7], steps: r[8] }));
  a.forEach((e) => map.set(e.id, e)); exercises.value = a;
  if (preview) fetch('ex.json').then((r) => r.json()).then((x) => (packed.value = x)).catch(() => {});
})());
export const exById = (id?: string): Ex | undefined => { if (!id) return; const c = S.value.customEx.find((x) => x.id === id); return c ? { ...c, cat: 'strength', level: 'Beginner', compound: false, secondary: [], mine: true } : map.get(id); };
export const nameOf = (id: string) => exById(id)?.name ?? id.replace(/_/g, ' ');
const has = new Set(local as string[]);
/** Two-frame picture strip: bundled for popular lifts, fetched from the public library for the rest. */
const packed = signal<Record<string, string>>({}); // the browser preview ships the pictures in one file
export const stripFor = (id?: string) => (id && has.has(id) ? (preview ? (packed.value[id] ? `data:image/webp;base64,${packed.value[id]}` : null) : `ex/${id}.webp`) : null);
export const remoteFrames = (id?: string) => (id && !preview && map.has(id) && !has.has(id) ? [0, 1].map((n) => `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${id}/${n}.jpg`) : null);
const fix = (s: string) => s.toLowerCase().replace(/\bdb\b/g, 'dumbbell').replace(/\bbb\b/g, 'barbell').replace(/\brdl\b/g, 'romanian deadlift').replace(/\babs\b/g, 'abdominals').replace(/\bquads?\b/g, 'quadriceps').replace(/\bdelts?\b/g, 'shoulders').replace(/pull-?\s?ups?/g, 'pull').replace(/push-?\s?ups?/g, 'push').replace(/[^a-z0-9 ]/g, ' ').replace(/\b(\w{3,}?)s\b/g, '$1').trim();
const idx = new WeakMap<Ex, [string, string]>();
export function findEx(q: string, f: { muscle?: string; gear?: string; cat?: string } = {}): Ex[] {
  const w = fix(q).split(/\s+/).filter(Boolean), mine = S.value.customEx.map((c) => exById(c.id)!);
  const out: [Ex, number][] = [];
  for (const e of [...mine, ...exercises.value]) {
    if (f.muscle && !e.primary.includes(f.muscle)) continue; if (f.gear && e.equipment !== f.gear) continue; if (f.cat && e.cat !== f.cat) continue;
    let t = idx.get(e); if (!t) idx.set(e, (t = [fix(e.name), fix([e.equipment, ...e.primary, e.cat].join(' '))]));
    let s = (has.has(e.id) ? 6 : 0) + (S.value.exNotes[e.id]?.fav ? 20 : 0), ok = true;
    for (const x of w) { if (new RegExp('\\b' + x).test(t[0])) s += 10; else if (t[1].includes(x)) s += 3; else { ok = false; break; } }
    if (ok) out.push([e, s - t[0].length / 20]);
  }
  return out.sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}
const WM: Record<string, [string, string]> = { chest: ['Pectoralis major', 'Pectoralis_major'], shoulders: ['Deltoid muscle', 'Deltoid_muscle'], triceps: ['Triceps', 'Triceps'], biceps: ['Biceps', 'Biceps'], forearms: ['Forearm', 'Forearm'], lats: ['Latissimus dorsi', 'Latissimus_dorsi_muscle'], 'middle back': ['Rhomboid muscles', 'Rhomboid_muscles'], 'lower back': ['Erector spinae', 'Erector_spinae_muscles'], traps: ['Trapezius', 'Trapezius'], abdominals: ['Rectus abdominis', 'Rectus_abdominis_muscle'], quadriceps: ['Quadriceps', 'Quadriceps'], hamstrings: ['Hamstring', 'Hamstring'], glutes: ['Gluteus maximus', 'Gluteus_maximus'], calves: ['Triceps surae', 'Triceps_surae_muscle'], adductors: ['Adductor muscles of the hip', 'Adductor_muscles_of_the_hip'], abductors: ['Gluteus medius', 'Gluteus_medius'], neck: ['Sternocleidomastoid', 'Sternocleidomastoid_muscle'] };
const WX: [RegExp, string, string][] = [[/bench press/i, 'Bench press', 'Bench_press'], [/deadlift/i, 'Deadlift', 'Deadlift'], [/squat/i, 'Squat', 'Squat_(exercise)'], [/pull-?ups?\b|pullups/i, 'Pull-up', 'Pull-up_(exercise)'], [/chin-?up/i, 'Chin-up', 'Chin-up'], [/push-?ups?|pushups/i, 'Push-up', 'Push-up'], [/lunge|split squat/i, 'Lunge', 'Lunge_(exercise)'], [/plank/i, 'Plank', 'Plank_(exercise)'], [/leg press/i, 'Leg press', 'Leg_press'], [/leg extension/i, 'Leg extension', 'Leg_extension'], [/leg curl/i, 'Leg curl', 'Leg_curl'], [/calf raise/i, 'Calf raises', 'Calf_raises'], [/wrist curl/i, 'Wrist curl', 'Wrist_curl'], [/curl/i, 'Biceps curl', 'Biceps_curl'], [/\bdips?\b/i, 'Dip', 'Dip_(exercise)'], [/crunch/i, 'Crunch', 'Crunch_(exercise)'], [/shoulder press|military press|dumbbell press$/i, 'Overhead press', 'Overhead_press'], [/pulldown/i, 'Pulldown exercise', 'Pulldown_exercise'], [/\brows?\b/i, 'Row', 'Row_(weight-lifting)'], [/shrug/i, 'Shoulder shrug', 'Shoulder_shrug'], [/fly|flye/i, 'Fly', 'Fly_(exercise)'], [/leg raise/i, 'Leg raise', 'Leg_raise'], [/kettlebell/i, 'Kettlebell', 'Kettlebell'], [/stairmaster|power stairs/i, 'Stair climber', 'Stair_climber'], [/treadmill/i, 'Treadmill', 'Treadmill']];
const W = 'https://en.wikipedia.org/wiki/';
export const wikiSearch = (q: string) => `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`;
export function wikiFor(e: Ex): { title: string; url: string }[] {
  const x = WX.find(([r]) => r.test(e.name)); const a = x ? [{ title: x[1], url: W + x[2] }] : [{ title: `Search for ${e.name}`, url: wikiSearch(e.name) }];
  return [...a, ...[...new Set([...e.primary, ...e.secondary])].slice(0, 4).filter((m) => WM[m]).map((m) => ({ title: WM[m][0], url: W + WM[m][1] }))];
}
export const videoSearch = (n: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(n + ' proper form')}`;
/** Library muscle names mapped to shapes on the body map. */
export const SHAPES: Record<string, string[]> = { chest: ['chest'], shoulders: ['front-deltoids', 'back-deltoids'], triceps: ['triceps'], biceps: ['biceps'], forearms: ['forearm'], lats: ['upper-back'], 'middle back': ['upper-back', 'trapezius'], 'lower back': ['lower-back'], traps: ['trapezius'], abdominals: ['abs', 'obliques'], quadriceps: ['quadriceps'], hamstrings: ['hamstring'], glutes: ['gluteal'], calves: ['calves', 'left-soleus', 'right-soleus'], adductors: ['adductor', 'abductors'], abductors: ['gluteal', 'abductors'], neck: ['neck'] };
/** Big groups for weekly volume, with a sensible weekly set range. */
export const GROUPS: [string, string[], number, number][] = [['Chest', ['chest'], 8, 20], ['Back', ['lats', 'middle back', 'traps', 'lower back'], 10, 22], ['Shoulders', ['shoulders'], 8, 20], ['Biceps', ['biceps'], 6, 16], ['Triceps', ['triceps'], 6, 16], ['Quads', ['quadriceps'], 8, 18], ['Hamstrings', ['hamstrings'], 6, 16], ['Glutes', ['glutes', 'abductors'], 4, 16], ['Calves', ['calves'], 6, 16], ['Abs', ['abdominals'], 4, 16]];
/** Direct sets count 1, helper muscles count a half. */
export function volume(items: { exId?: string; sets: number }[]): Record<string, number> {
  const v: Record<string, number> = {}; for (const i of items) { const e = exById(i.exId); if (!e || e.cat === 'cardio' || e.cat === 'stretching') continue; for (const [g, ms] of GROUPS) { const k = e.primary.some((m) => ms.includes(m)) ? 1 : e.secondary.some((m) => ms.includes(m)) ? 0.5 : 0; if (k) v[g] = (v[g] ?? 0) + i.sets * k; } } return v;
}
