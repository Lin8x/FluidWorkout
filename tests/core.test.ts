import { MOVES, pose, moveFor } from '../src/ui/Demo';
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import LABELS from '../src/data/food-labels.json';
import { rankLabels } from '../src/lib/vision';
import { parseLabel } from '../src/lib/ocr';
import { useText, searchBrands, brandByCode } from '../src/lib/brands';
import { zipSync, strToU8 } from 'fflate';
import { planFor, moveKcal, learnedBurn, ageOf, trend } from '../src/lib/nutrition';
import { blank, S, set } from '../src/lib/store';
import { loadFoods, search, servingsOf, library, commons, fromOFF, fromFDC } from '../src/lib/foods';
import { loadExercises, exById, findEx, volume } from '../src/lib/exercises';
import { build, suggest, repRange, type Ask } from '../src/lib/split';
import { PATTERNS, NAME_HINTS } from '../src/data/patterns';
import { RECIPES } from '../src/data/recipes';
import { Track } from '../src/lib/gps';
import { importWorkbook, sheetId } from '../src/lib/xlsx';
import { flag, readText } from '../src/lib/labs';
import { nightsFrom } from '../src/lib/health';
import { appleReader, readCsv, csv, exportCsv } from '../src/lib/importers';
import { recipeNutri, foodAnalysis, digest } from '../src/lib/insight';
import { addDays, dayOf, load, toKg, weekOf } from '../src/lib/util';

beforeAll(async () => {
  globalThis.fetch = (async (u: string) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync('public/' + u, 'utf8')) })) as any;
  await Promise.all([loadFoods(), loadExercises()]);
});
const P = () => ({ ...blank().profile, birth: '1995-06-01' });

describe('targets', () => {
  it('matches Mifflin-St Jeor by hand', () => { const p = { ...P(), goal: 'maintain' as const, activity: 1.45 }; const b = 800 + 6.25 * 175 - 5 * ageOf(p.birth) + 5; expect(planFor(p, 80).bmr).toBe(Math.round(b)); expect(planFor(p, 80).targets.kcal).toBe(Math.round((b * 1.45) / 10) * 10); });
  it('macros add back up to the calories', () => { const t = planFor(P(), 80).targets; expect(Math.abs(t.p * 4 + t.c * 4 + t.f * 9 - t.kcal)).toBeLessThan(8); });
  it('caps the pace and never goes under the floor', () => { const r = planFor({ ...P(), sex: 'female', heightCm: 155, rate: 1.5 }, 55); expect(r.rate).toBeLessThanOrEqual(0.55); expect(r.targets.kcal).toBeGreaterThanOrEqual(1200); });
  it.each([[{ birth: addDays(dayOf(), -365 * 15) }, 70], [{ pregnant: true }, 70], [{}, 50]])('holds at maintenance when a deficit is not appropriate', (o, kg) => { const r = planFor({ ...P(), ...o }, kg); expect(Math.abs(r.targets.kcal - r.tdee)).toBeLessThanOrEqual(5); expect(r.notes.length).toBeGreaterThan(0); });
  it('learns burn from intake and weight', () => { const s = blank(); for (let i = 1; i <= 20; i++) { const d = addDays(dayOf(), -i); s.log.push({ id: '' + i, day: d, t: 0, meal: 'lunch', name: 'x', src: '', n: { kcal: 2000, p: 0, c: 0, f: 0 } }); s.weights.unshift({ day: d, kg: 80 + i * (0.5 / 7) }); } expect(learnedBurn(s)!.kcal).toBeCloseTo(2550, -1); });
  it('walking energy is about half a kcal per kg per km', () => { expect(moveKcal(5000, 60, 80, 'walk')).toBe(200); });
});
describe('food', () => {
  it('puts the plain food first', () => { expect(search('banana')[0].name).toBe('Banana'); expect(search('eggs')[0].name).toMatch(/Egg/); expect(search('chicken breast')[0].name).toBe('Chicken breast, cooked'); expect(search('strawberries')[0].name).toBe('Strawberries'); expect(search('tomatoes')[0].name).toMatch(/Tomato/); });
  it('has restaurant items as whole portions', () => { const b = search('double double in-n-out', 10).find((f) => f.src === 'menu')!; expect(b.brand).toMatch(/In-N-Out/); expect(b.per.kcal).toBeGreaterThan(400); expect(servingsOf(b)).toEqual([{ label: 'item', g: 100 }]); });
  it('searches packaged products and finds them by barcode', () => { const t = gunzipSync(fs.readFileSync('public/brands.bin')).toString(); useText(t); const r = searchBrands('chobani vanilla'); expect(r.length).toBeGreaterThan(3); for (const f of r) expect(f.name.toLowerCase()).toMatch(/chobani/); const c = r.find((f) => f.barcode)!.barcode!; expect(brandByCode(c)!.name).toBe(r.find((f) => f.barcode)!.name); expect(brandByCode('0' + c)!.barcode).toBe(c); expect(brandByCode('99999999999999')).toBeNull(); const s = performance.now(); searchBrands('milk chocolate'); expect(performance.now() - s).toBeLessThan(1500); });
  it('every photo label points at a real food with a sane range', () => { for (const [n, i, lo, mid, hi] of LABELS as [string, number, number, number, number][]) { expect(library.value[i], n).toBeTruthy(); expect(lo).toBeLessThan(mid); expect(mid).toBeLessThan(hi); } });
  it('turns AI scores into guesses and rejects pictures with no food', () => { const n = LABELS.length, v = (o: Record<number, number>) => { const a = new Float32Array(n + 10).fill(0.01); for (const [k, x] of Object.entries(o)) a[+k] = x; return a; }; expect(rankLabels([v({ 5: 0.2, 9: 0.17 })])!.slice(0, 2).map((x) => x.i)).toEqual([5, 9]); expect(rankLabels([v({ 5: 0.05 })])).toBeNull(); expect(rankLabels([v({ 5: 0.15, [n + 2]: 0.2 })])).toBeNull(); expect(rankLabels([v({ 5: 0.2 }), v({ 30: 0.18 })])!.slice(0, 2).map((x) => x.i)).toEqual([5, 30]); });
  it('reads Open Food Facts and USDA records', () => { const f = fromOFF({ code: '1', product_name: 'Bar', serving_quantity: '40', nutriments: { energy_100g: 1674, proteins_100g: 10, sodium_100g: 0.2 } })!; expect(f.per.kcal).toBe(400); expect(f.per.na).toBe(200); expect(f.servings[0].g).toBe(40); expect(fromFDC({ fdcId: 1, description: 'OATS', foodNutrients: [{ nutrientId: 1008, value: 380 }, { nutrientId: 1003, value: 13 }] })!.per.p).toBe(13); expect(fromOFF({ code: '2', nutriments: {} })).toBeNull(); });
  it('every recipe part exists and adds up', () => { for (const r of RECIPES) { for (const [n] of r.parts) expect(commons.value.some((c) => c.name === n), n).toBe(true); const k = recipeNutri(r)!.kcal; expect(k).toBeGreaterThan(200); expect(k).toBeLessThan(900); } });
});
describe('labels', () => {
  it('reads a nutrition panel, with the usual misreads', () => { const f = parseLabel('Nutrition Facts\n8 servings per container\nServing size 2/3 cup (55g)\nAmount per serving\nCalories 230\nTotal Fat 8g 10%\nSaturated Fat 1g 5%\nTrans Fat Og\nSodium 160mg 7%\nTotal Carbohydrate 37g 13%\nDietary Fiber 4g 14%\nTotal Sugars 12q\nProtein 3g')!; expect(f.servings[0].g).toBe(55); expect(f.per).toEqual({ kcal: 418, p: 5.5, c: 67.3, f: 14.5, fib: 7.3, sug: 21.8, sat: 1.8, na: 290.9 }); expect(parseLabel('Serving size 2/3 cup (550)\nCalories 230\nTotal Fat 8g\nTotal Carbohydrate 379\nProtein 39')!.per).toMatchObject({ kcal: 418, c: 67.3 }); expect(parseLabel('a picture of a cat')).toBeNull(); });
});
describe('training', () => {
  it('every pattern and name hint points at a real exercise', () => { for (const p of Object.values(PATTERNS)) for (const o of p.options) expect(exById(o.id), o.id).toBeTruthy(); for (const [, id] of NAME_HINTS) expect(exById(id), id).toBeTruthy(); });
  const base: Ask = { style: 'hypertrophy', days: 3, minutes: 60, gear: ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'bar'], level: 2, focus: [], avoid: [] };
  it('builds every combination without empty days', () => { for (const style of ['hypertrophy', 'strength', 'calisthenics', 'powerbuilding', 'general', 'fatloss'] as const) for (let days = 2; days <= 6; days++) for (const minutes of [30, 45, 60, 90]) for (const gear of [base.gear, ['bodyweight'], ['dumbbell', 'bodyweight']] as Ask['gear'][]) { const p = build({ ...base, style, days, minutes, gear }, (i) => i); expect(p.days.length).toBe(days); for (const d of p.days) { expect(d.items.length).toBeGreaterThanOrEqual(2); expect(new Set(d.items.map((i) => i.exId)).size).toBe(d.items.length); } } });
  it('leaves out lifts that load a sore joint', () => { const p = build({ ...base, avoid: ['back', 'knee'] }, (i) => i); const bad = Object.values(PATTERNS).flatMap((x) => x.options).filter((o) => o.j?.some((j) => j === 'back' || j === 'knee')).map((o) => o.id); for (const d of p.days) for (const i of d.items) expect(bad).not.toContain(i.exId); });
  it('calisthenics sticks to the body when it can', () => { const p = build({ ...base, style: 'calisthenics' }, (i) => i); expect(p.days[0].items[0].exId).toBe('Bodyweight_Squat'); });
  it('double progression', () => { const kg = 50 / 2.2046226218; expect(suggest([{ kg, reps: 12 }, { kg, reps: 12 }], '8-12', true)!.dir).toBe(1); expect(suggest([{ kg, reps: 12 }, { kg, reps: 9 }], '8-12', true)!.dir).toBe(0); expect(suggest([{ kg, reps: 6 }], '8-12', true)!.dir).toBe(-1); expect(suggest([{ kg, reps: 8 }], '8', true, true)!.kg).toBeLessThan(kg); expect(repRange('15 each dir')).toEqual([15, 15]); });
  it('weights survive unit changes', () => { for (const v of [2.5, 12.5, 32.5, 67.5, 135]) expect(load(toKg(v, 'us'), 'us')).toBe(v); });
  it('search understands shorthand', () => { expect(findEx('db bench')[0].id).toBe('Dumbbell_Bench_Press'); expect(findEx('pull ups')[0].name).toMatch(/Pull/); expect(volume([{ exId: 'Dumbbell_Bench_Press', sets: 4 }])).toMatchObject({ Chest: 4, Triceps: 2 }); });
});
describe('spreadsheet', () => {
  const cell = (r: number, c: number, v: string | number) => (typeof v === 'number' ? `<c r="${String.fromCharCode(65 + c)}${r}"><v>${v}</v></c>` : `<c r="${String.fromCharCode(65 + c)}${r}" t="inlineStr"><is><t>${v}</t></is></c>`);
  const H = ['Exercise', 'Target Muscle', 'Sets x Reps', '% of Max', 'Your Max /Base Weight (lb)', 'Working Weight (lb)', 'Warm-up 1', 'Rest', 'Image / Notes'];
  const rows: (string | number)[][] = [['3-Day Track: Day 1 - Push'], ['about'], [], H, ['WARM-UP'], ['Arm Circles', 'Shoulders', '2 x 15 each dir', 1, 0, 0, 0, '20s'], ['WORKOUT'], ['Flat DB Bench Press', 'Chest', '4 x 6-8', 0.75, 60, 45, 22.5, '90s'], ['OPTIONAL Finisher'], ['BW Pull-Ups / Assisted Pull-Ups', 'Lats', '3 x 8', 0.5, 140, 140, 200, '2m'], ['3-Day Track: Day 1 - Push'], ['about'], [], H, ['Arm Circles', 'Shoulders', '9 x 99', 3, 0, -5, 0, '20s']];
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', R = 'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"';
  const file = zipSync({ 'xl/workbook.xml': strToU8(`<workbook ${ns}><sheets><sheet name="D1" sheetId="1" r:id="rId1"/></sheets></workbook>`), 'xl/_rels/workbook.xml.rels': strToU8(`<Relationships ${R}><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`), 'xl/worksheets/sheet1.xml': strToU8(`<worksheet ${ns}><sheetData>${rows.map((r, i) => (r.length ? `<row r="${i + 1}">${r.map((v, c) => cell(i + 1, c, v)).join('')}</row>` : '')).join('')}</sheetData><drawing r:id="rId1"/></worksheet>`), 'xl/worksheets/_rels/sheet1.xml.rels': strToU8(`<Relationships ${R}><Relationship Id="rId1" Target="../drawings/drawing1.xml"/></Relationships>`), 'xl/drawings/drawing1.xml': strToU8('<d:wsDr xmlns:d="x" xmlns:a="a" xmlns:r="r"><d:oneCellAnchor><d:from><d:col>8</d:col><d:row>7</d:row></d:from><d:pic><a:blip r:embed="rId1"/></d:pic></d:oneCellAnchor></d:wsDr>'), 'xl/drawings/_rels/drawing1.xml.rels': strToU8(`<Relationships ${R}><Relationship Id="rId1" Target="../media/image1.png"/></Relationships>`), 'xl/media/image1.png': new Uint8Array([1]) });
  it('reads the first table, its weights and pictures, and skips copies', async () => {
    const r = await importWorkbook(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, 'x.xlsx'); const it = r.programs[0].days[0].items;
    expect(r.programs[0].name).toBe('3-Day Track'); expect(it.map((i) => i.section)).toEqual(['warm', 'main', 'extra']); expect(it[1]).toMatchObject({ exId: 'Dumbbell_Bench_Press', sets: 4, reps: '6-8', rest: 90, pct: 0.75 }); expect(load(it[1].kg, 'us')).toBe(45); expect(it[2]).toMatchObject({ assist: true, rest: 120 });
    expect(r.skipped).toBe(1); expect(r.pics).toEqual([{ program: 0, day: 0, item: 1, path: 'xl/media/image1.png' }]);
  });
  it('spots a Google Sheets link', () => { expect(sheetId('https://docs.google.com/spreadsheets/d/abc-123_X/edit#gid=0')).toBe('abc-123_X'); });
});
describe('gps', () => {
  const run = (fs: [number, number, number, number][]) => { const t = new Track(); fs.forEach(([lat, lon, acc, s]) => t.push({ lat, lon, acc, t: s * 1000 })); return t.m; };
  it('measures a straight line', () => { expect(run(Array.from({ length: 101 }, (_, i) => [40 + i * 0.0001, -74, 5, i * 9]))).toBeCloseTo(1112, -1.5); });
  it('ignores jitter, bad fixes and jumps', () => { expect(run(Array.from({ length: 200 }, (_, i) => [40 + (i % 2) * 0.00002, -74, 8, i]))).toBe(0); expect(run([[40, -74, 5, 0], [41, -74, 5, 10], [40.0002, -74, 90, 20]])).toBe(0); });
});
describe('labs', () => {
  it('reads pasted rows and prefers the printed range', () => { const r = readText('Hemoglobin A1c 5.9 H % 4.8-5.6\nLDL Cholesterol 92 mg/dL <100\nVitamin D, 25-OH 22 ng/mL 30-100\nVitamin B12 540 pg/mL'); expect(r.map((x) => [x.key, x.value])).toEqual([['a1c', 5.9], ['ldl', 92], ['vitd', 22], ['b12', 540]]); expect(r.map((x) => flag(x).f)).toEqual(['high', 'in', 'low', 'in']); });
  it('does not judge a value in other units', () => { expect(flag({ key: 'glucose', value: 5.2, unit: 'mmol/L' }).f).toBe('none'); });
});
describe('imports and exports', () => {
  it('Apple Health export, split across chunks', () => { const a = appleReader(); const x = '<HealthData><Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Scale" unit="lb" startDate="2026-12-01 08:00:00 -0500" endDate="2026-12-01 08:00:00 -0500" value="176.37"/><Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2026-12-01 09:00:00 -0500" endDate="2026-12-01 09:10:00 -0500" value="900"/><Record type="HKQuantityTypeIdentifierStepCount" sourceName="Watch" unit="count" startDate="2026-12-01 09:00:00 -0500" endDate="2026-12-01 09:10:00 -0500" value="1000"/><Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-12-01 01:00:00 -0500" endDate="2026-12-01 05:00:00 -0500" value="HKCategoryValueSleepAnalysisAsleepDeep"/></HealthData>'; const b = new TextEncoder().encode(x); a.push(b.slice(0, 150)); a.push(b.slice(150, 400)); a.push(b.slice(400), true); const r = a.done(); expect([...r.weights.values()][0]).toBeCloseTo(80, 1); expect([...r.steps.values()]).toEqual([1000]); expect(r.nights[0].deep).toBe(240); });
  it('joins a night that crosses midnight and keeps sources apart', () => { const s = (a: string, b: string, k: string, n: string) => ({ startDate: a, endDate: b, sleepState: k, sourceName: n }); const r = nightsFrom([s('2026-12-01T23:00:00Z', '2026-12-02T01:00:00Z', 'light', 'A'), s('2026-12-02T01:30:00Z', '2026-12-02T06:00:00Z', 'deep', 'A'), s('2026-12-01T23:00:00Z', '2026-12-02T06:00:00Z', 'asleep', 'B')]); expect(r.length).toBe(2); });
  it('MyFitnessPal, weight and sleep CSV', () => { expect(readCsv('Date,Meal,Calories,Fat (g),Carbohydrates (g),Protein (g)\n2026-12-01,Breakfast,"1,020",20,50,30', true).foods[0].n).toMatchObject({ kcal: 1020, p: 30, c: 50, f: 20 }); expect(readCsv('Date,Weight (lb)\n12/01/2026,176.4', true).weights[0][1]).toBeCloseTo(80, 1); const n = readCsv('Start;End;Deep\n2026-12-01 23:00:00;2026-12-02 07:00:00;1:30', true).nights[0]; expect((n.end - n.start) / 36e5).toBe(8); expect(n.deep).toBe(90); });
  it('exports safely', () => { S.value = blank(); set(() => ({ log: [{ id: 'a', day: '2026-12-01', t: 0, meal: 'lunch', name: '=HYPERLINK("x"), pie', src: '', n: { kcal: 5, p: 0, c: 0, f: 0 } }] })); const r = csv(exportCsv.food()); expect(r[1][3]).toBe('\'=HYPERLINK("x"), pie'); });
  it('empty data never breaks insights', () => { S.value = blank(); expect(foodAnalysis()).toEqual({ best: [], worst: [] }); expect(digest(dayOf()).logged).toBe(0); expect(weekOf('2027-01-01')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']); });
});

describe('buddy demos', () => {
  it('keeps every limb the same length through the whole movement', () => {
    const d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    for (const [n, m] of Object.entries(MOVES)) for (let k = 0; k <= 1.001; k += 0.05) {
      const s = pose(m, Math.min(1, k));
      expect(d(s.sh, s.arm.j), n).toBeCloseTo(15.5, 1); expect(d(s.arm.j, s.arm.e), n).toBeCloseTo(14.5, 1);
      expect(d(s.leg.j, s.leg.e), n).toBeCloseTo(21, 1); expect(Math.abs(d(s.hip, s.leg.j) - 22), n).toBeLessThan(0.2);
      for (const v of [s.arm.e, s.leg.e, s.hip, s.sh]) expect(Number.isFinite(v[0] + v[1]), n).toBe(true);
    }
  });
  it('only claims lifts it can show', () => {
    const f = (name: string) => moveFor({ name, cat: 'strength' } as any);
    expect(f('Barbell Squat')).toBe('squat'); expect(f('Romanian Deadlift')).toBe('hinge'); expect(f('Wide-Grip Lat Pulldown')).toBe('pulldown'); expect(f('Seated Cable Rows')).toBe('cablerow'); expect(f('Lying Leg Curls')).toBe('legcurl'); expect(f('Front Barbell Squat')).toBe(null); expect(f('Side Lateral Raise')).toBe('lateral'); expect(f('Pullups')).toBe('pullup');
    expect(f('One-Arm Dumbbell Row')).toBe(null); expect(f('Incline Barbell Press')).toBe(null); expect(f('Handstand Push-Ups')).toBe(null); expect(moveFor({ name: 'Calf Stretch', cat: 'stretching' } as any)).toBe(null);
  });
});
