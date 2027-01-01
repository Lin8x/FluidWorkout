/** Common blood markers. Ranges are general adult reference ranges and only used when the report prints none. */
export interface Marker { key: string; label: string; re: RegExp; unit: string; lo?: number; hi?: number; what: string; tip: string; wiki: string; group: string }
const m = (group: string, key: string, label: string, re: RegExp, unit: string, lo: number | undefined, hi: number | undefined, what: string, tip: string, wiki: string): Marker => ({ group, key, label, re, unit, lo, hi, what, tip, wiki });
export const MARKERS: Marker[] = [
  m('Blood sugar', 'a1c', 'Hemoglobin A1c', /a1c|glycated|hba1c/i, '%', undefined, 5.6, 'Average blood sugar over about three months.', 'Fiber, regular walks and strength training all help blood sugar.', 'Glycated_hemoglobin'),
  m('Blood sugar', 'glucose', 'Glucose, fasting', /glucose/i, 'mg/dL', 70, 99, 'Sugar in your blood at the time of the test.', 'A walk after meals blunts the rise. Was this test fasted?', 'Blood_sugar_level'),
  m('Cholesterol', 'ldl', 'LDL cholesterol', /\bldl\b/i, 'mg/dL', undefined, 99, 'The cholesterol linked most closely to clogged arteries.', 'Swapping saturated fat for olive oil, nuts and fish, and eating more oats and beans, tends to lower it.', 'Low-density_lipoprotein'),
  m('Cholesterol', 'hdl', 'HDL cholesterol', /\bhdl\b(?!.*ratio)/i, 'mg/dL', 40, undefined, 'Helps carry cholesterol away.', 'Regular exercise and not smoking support it.', 'High-density_lipoprotein'),
  m('Cholesterol', 'chol', 'Total cholesterol', /cholesterol(, | )?total|total cholesterol/i, 'mg/dL', undefined, 199, 'All cholesterol added together.', 'Look at LDL and HDL for the fuller picture.', 'Cholesterol'),
  m('Cholesterol', 'tg', 'Triglycerides', /triglycerid/i, 'mg/dL', undefined, 149, 'Fat carried in the blood.', 'Less added sugar and alcohol, and some weight loss, often bring it down.', 'Triglyceride'),
  m('Iron', 'ferritin', 'Ferritin', /ferritin/i, 'ng/mL', 30, 300, 'Your stored iron.', 'Lean red meat, beans and spinach have iron. Vitamin C helps you absorb it. Ask before taking iron pills.', 'Ferritin'),
  m('Iron', 'hgb', 'Hemoglobin', /h(a)?emoglobin(?!.*a1c)|\bhgb\b/i, 'g/dL', 12, 17.5, 'Carries oxygen in red blood cells.', 'Low values can make training feel harder and have many causes.', 'Hemoglobin'),
  m('Vitamins', 'vitd', 'Vitamin D', /vitamin d|25-?\s?(oh|hydroxy)/i, 'ng/mL', 30, 100, 'Supports bones and muscle.', 'Sunlight, oily fish and fortified milk provide it. Ask about a supplement dose.', 'Vitamin_D'),
  m('Vitamins', 'b12', 'Vitamin B12', /b-?12|cobalamin/i, 'pg/mL', 200, 900, 'Needed for nerves and blood cells.', 'Found in meat, eggs and dairy. Vegans usually need a supplement.', 'Vitamin_B12'),
  m('Kidneys', 'creat', 'Creatinine', /creatinine(?!.*ratio)/i, 'mg/dL', 0.6, 1.3, 'A kidney marker that also rises with muscle mass.', 'Creatine supplements and hard training can raise it. Tell your doctor if you use them.', 'Creatinine'),
  m('Kidneys', 'egfr', 'eGFR', /egfr|glomerular/i, 'mL/min/1.73m²', 60, undefined, 'How well the kidneys filter.', 'If this is low, ask before eating a high-protein diet.', 'Renal_function'),
  m('Kidneys', 'bun', 'Urea nitrogen (BUN)', /\bbun\b|urea nitrogen/i, 'mg/dL', 7, 20, 'A protein waste product.', 'High protein or not drinking enough can nudge it up.', 'Blood_urea_nitrogen'),
  m('Liver', 'alt', 'ALT', /\balt\b|\bsgpt\b|alanine/i, 'U/L', undefined, 40, 'A liver enzyme.', 'Heavy lifting in the days before a test can raise it.', 'Alanine_transaminase'),
  m('Liver', 'ast', 'AST', /\bast\b|\bsgot\b|aspartate/i, 'U/L', undefined, 40, 'An enzyme from liver and muscle.', 'Heavy lifting in the days before a test can raise it.', 'Aspartate_transaminase'),
  m('Thyroid', 'tsh', 'TSH', /\btsh\b|thyrotropin|thyroid stim/i, 'mIU/L', 0.4, 4.5, 'Tells the thyroid how hard to work.', 'The thyroid affects energy and weight. Your doctor can say if this matters.', 'Thyroid-stimulating_hormone'),
  m('Hormones', 'testo', 'Testosterone, total', /testosterone(?!.*free)/i, 'ng/dL', undefined, undefined, 'Varies a lot by sex, age and time of day.', 'Sleep, enough food and resistance training support healthy levels.', 'Testosterone'),
  m('Inflammation', 'crp', 'hs-CRP', /\bcrp\b|c-reactive/i, 'mg/L', undefined, 3, 'A general sign of inflammation.', 'A cold or a hard workout can raise it for a few days.', 'C-reactive_protein'),
  m('Minerals', 'na', 'Sodium', /\bsodium\b/i, 'mmol/L', 135, 145, 'Helps keep fluid in balance.', 'This reflects fluid balance more than how salty your food is.', 'Sodium_in_biology'),
  m('Minerals', 'k', 'Potassium', /\bpotassium\b/i, 'mmol/L', 3.5, 5.1, 'Keeps heart and muscles working.', 'Do not start potassium supplements on your own.', 'Potassium_in_biology'),
  m('Minerals', 'mg', 'Magnesium', /magnesium/i, 'mg/dL', 1.7, 2.3, 'Used by muscles and nerves.', 'Nuts, seeds, beans and greens are rich in it.', 'Magnesium_in_biology'),
];
export const markerFor = (n: string) => MARKERS.find((x) => x.re.test(n));
const same = (a: string, b: string) => a.toLowerCase().replace(/[\sµ]/g, '') === b.toLowerCase().replace(/[\sµ]/g, '');
export type Flag = 'low' | 'high' | 'in' | 'none';
/** Uses the range printed on the report first. A general range applies only when the units match. */
export function flag(r: { key: string; value: number; unit: string; lo?: number; hi?: number }): { f: Flag; lo?: number; hi?: number; own: boolean } {
  let { lo, hi } = r; const own = lo != null || hi != null; if (!own) { const k = MARKERS.find((x) => x.key === r.key); if (k && same(k.unit, r.unit)) { lo = k.lo; hi = k.hi; } }
  if (lo == null && hi == null) return { f: 'none', own }; return { f: lo != null && r.value < lo ? 'low' : hi != null && r.value > hi ? 'high' : 'in', lo, hi, own };
}
/** Pull "name value unit low-high" rows out of pasted report text, on the device. */
export function readText(text: string) {
  const out: { key: string; label: string; value: number; unit: string; lo?: number; hi?: number }[] = [];
  for (const line of text.split(/\n/)) {
    const k = markerFor(line); if (!k || out.some((o) => o.key === k.key)) continue;
    const rest = line.replace(/a1c|b-?12|25-?\s?(oh|hydroxy)\w*|1\.73/gi, ' '), v = rest.match(/(?:^|[\s:|])(\d+(?:\.\d+)?)\s*(?:[HL]\b)?\s*([%a-zµ/]+(?:\/[\w.]+)?)?/i); if (!v) continue;
    const after = rest.slice(rest.indexOf(v[1]) + v[1].length), rg = after.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/), lt = after.match(/<\s*=?\s*(\d+(?:\.\d+)?)/), gt = after.match(/>\s*=?\s*(\d+(?:\.\d+)?)/);
    out.push({ key: k.key, label: k.label, value: +v[1], unit: v[2] && /[%/]/.test(v[2]) ? v[2] : k.unit, ...(rg ? { lo: +rg[1], hi: +rg[2] } : lt ? { hi: +lt[1] } : gt ? { lo: +gt[1] } : {}) });
  }
  return out;
}
