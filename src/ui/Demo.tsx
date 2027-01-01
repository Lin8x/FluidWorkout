import { useEffect, useRef, useState } from 'preact/hooks';
import type { Buddy as B } from '../lib/types';
import type { Ex } from '../lib/exercises';
import { Buddy } from './Buddy';
import { Icon } from './kit';
import { still } from './motion';
/** The buddy acting out a lift: a small jointed figure moved between two poses. Lengths stay fixed, elbows and knees are solved. */
type V = [number, number];
interface Pose { hip: V; lean: number; hand?: V; grip?: V; foot?: V; leg?: V; hand2?: V; foot2?: V; heel?: number }
type Prop = 'plate' | 'bells' | 'bar' | 'cable' | 'high' | 'bench' | 'seat' | 'sled' | 'rails';
interface Move { name: string; a: Pose; b: Pose; props?: Prop[]; knee?: 1 | -1; elbow?: 1 | -1; front?: boolean; cyc?: boolean; cable?: V; slow?: number; arc?: boolean; shin?: { at: V; a: number; b: number } }
const T = 30, UA = 15.5, FA = 14.5, TH = 22, SH = 21;
const stand: V = [66, 63.300], ft: V = [66, 106];
// hip: where the hips are. lean: torso angle from upright. hand: measured from the shoulder. grip: fixed in the room. leg: foot measured from the hip.
export const MOVES: Record<string, Move> = {
  squat: { name: 'Squat', a: { hip: stand, lean: 4, hand: [5, 3], foot: ft }, b: { hip: [50, 87], lean: 36, hand: [5, 5], foot: ft }, props: ['plate'] },
  goblet: { name: 'Squat', a: { hip: stand, lean: 2, hand: [11, 8], foot: ft }, b: { hip: [50, 87], lean: 26, hand: [12, 8], foot: ft }, props: ['bells'] },
  air: { name: 'Squat', a: { hip: stand, lean: 2, hand: [6, 26], foot: ft }, b: { hip: [50, 87], lean: 28, hand: [28, 6], foot: ft } },
  hinge: { name: 'Hip hinge', a: { hip: stand, lean: 3, hand: [2, 29], foot: ft }, b: { hip: [50, 69], lean: 76, hand: [1, 29], foot: ft }, props: ['plate'] },
  lunge: { name: 'Lunge', a: { hip: [66, 66], lean: 2, hand: [1, 29], foot: [82, 106], foot2: [50, 105] }, b: { hip: [66, 84], lean: 4, hand: [1, 29], foot: [84, 106], foot2: [44, 104] }, props: ['bells'] },
  press: { name: 'Chest press', a: { hip: [82, 78], lean: -90, hand: [3, -29], foot: [112, 106] }, b: { hip: [82, 78], lean: -90, hand: [6, -8], foot: [112, 106] }, props: ['bench', 'plate'] },
  pushup: { name: 'Push-up', a: { hip: [84, 87], lean: -76, grip: [57, 107], foot: [124, 104] }, b: { hip: [84, 99], lean: -86, grip: [57, 107], foot: [124, 104] } },
  overhead: { name: 'Overhead press', a: { hip: stand, lean: 0, hand: [8, -4], foot: ft }, b: { hip: stand, lean: 0, hand: [1, -29.500], foot: ft }, props: ['plate'] },
  pullup: { name: 'Pull-up', a: { hip: [70, 61], lean: 0, grip: [72, 2], leg: [-12, 35] }, b: { hip: [66, 40], lean: -10, grip: [72, 2], leg: [-10, 35] }, props: ['bar'], elbow: 1 },
  pulldown: { name: 'Pulldown', a: { hip: [66, 84], lean: -2, hand: [9, -28], foot: [88, 106] }, b: { hip: [66, 84], lean: -12, hand: [14, -2], foot: [88, 106] }, props: ['seat', 'cable'], cable: [78, 4], elbow: 1 },
  cablerow: { name: 'Seated row', a: { hip: [52, 88], lean: 10, hand: [27, 11], foot: [92, 94] }, b: { hip: [52, 88], lean: -4, hand: [8, 15], foot: [92, 94] }, props: ['seat', 'cable'], cable: [150, 82] },
  row: { name: 'Bent-over row', a: { hip: [52, 69], lean: 68, hand: [1, 29], foot: ft }, b: { hip: [52, 69], lean: 64, hand: [-7, 11], foot: ft }, props: ['plate'] },
  curl: { name: 'Curl', a: { hip: stand, lean: 0, hand: [4, 29], foot: ft }, b: { hip: stand, lean: -2, hand: [11, 5], foot: ft }, props: ['bells'] },
  pushdown: { name: 'Triceps pushdown', a: { hip: stand, lean: 8, hand: [14, 10], foot: ft }, b: { hip: stand, lean: 8, hand: [3, 29.500], foot: ft }, props: ['cable'], cable: [92, 4] },
  overext: { name: 'Overhead extension', a: { hip: stand, lean: 0, hand: [-7, -5], foot: ft }, b: { hip: stand, lean: 0, hand: [1, -29.500], foot: ft }, props: ['bells'], elbow: -1 },
  dip: { name: 'Dip', a: { hip: [66, 66], lean: 6, grip: [70, 65], leg: [-19, 27] }, b: { hip: [62, 84], lean: 18, grip: [70, 65], leg: [-17, 18] }, props: ['rails'] },
  lateral: { name: 'Side raise', front: true, arc: true, a: { hip: [80, 65], lean: 0, hand: [4, 29] }, b: { hip: [80, 65], lean: 0, hand: [29, 2] }, props: ['bells'] },
  raise: { name: 'Front raise', arc: true, a: { hip: stand, lean: 0, hand: [3, 29.500], foot: ft }, b: { hip: stand, lean: -2, hand: [29, 0], foot: ft }, props: ['bells'] },
  facepull: { name: 'Face pull', a: { hip: stand, lean: 0, hand: [29, -6], foot: ft }, b: { hip: stand, lean: -6, hand: [5, -9], foot: ft }, props: ['cable'], cable: [150, 24], elbow: 1 },
  legpress: { name: 'Leg press', a: { hip: [58, 92], lean: -52, hand: [18, 22], leg: [35.500, -24] }, b: { hip: [58, 92], lean: -52, hand: [18, 22], leg: [20, -17] }, props: ['sled'], knee: 1 },
  legext: { name: 'Leg extension', a: { hip: [60, 80], lean: -8, hand: [4, 28] }, b: { hip: [60, 80], lean: -8, hand: [4, 28] }, props: ['seat'], shin: { at: [82, 80], a: 90, b: -4 } },
  legcurl: { name: 'Leg curl', a: { hip: [76, 78], lean: 90, hand: [10, 20] }, b: { hip: [76, 78], lean: 90, hand: [10, 20] }, props: ['bench'], shin: { at: [54, 78], a: 180, b: 278 } },
  calf: { name: 'Calf raise', a: { hip: [66, 63.300], lean: 0, hand: [2, 29], foot: [64, 106], heel: 0 }, b: { hip: [68, 57], lean: 0, hand: [2, 29], foot: [67, 99.500], heel: 1 }, props: ['bells'] },
  bridge: { name: 'Hip thrust', a: { hip: [72, 99], lean: -91, hand: [22, 6], foot: [98, 106] }, b: { hip: [70, 83], lean: -119, hand: [24, 7], foot: [98, 106] }, slow: 1.1 },
  crunch: { name: 'Crunch', a: { hip: [84, 99], lean: -91, hand: [-4, -7], foot: [112, 106] }, b: { hip: [84, 99], lean: -56, hand: [-2, -8], foot: [112, 106] } },
  legraise: { name: 'Hanging leg raise', a: { hip: [68, 61], lean: 0, grip: [70, 2], leg: [-1, 42.800] }, b: { hip: [66, 60], lean: -6, grip: [70, 2], leg: [42.500, -4] }, props: ['bar'], elbow: 1, arc: true },
  plank: { name: 'Plank', a: { hip: [84, 94], lean: -84, grip: [41, 106], foot: [126, 104] }, b: { hip: [84, 92.500], lean: -84, grip: [41, 106], foot: [126, 104] }, elbow: 1, slow: 1.8 },
  run: { name: 'Steady pace', cyc: true, a: { hip: [70, 64], lean: 8, hand: [12, 20], hand2: [-12, 22], foot: [88, 103], foot2: [50, 101] }, b: { hip: [70, 63.500], lean: 8, hand: [-12, 22], hand2: [12, 20], foot: [50, 101], foot2: [88, 103] }, slow: 0.5 },
};
const RULES: [RegExp, string][] = [
  [/plank|side bridge/i, 'plank'], [/treadmill|jogging|running|walking, |sprint|elliptical|stair/i, 'run'], [/calf/i, 'calf'], [/leg press/i, 'legpress'], [/leg extension/i, 'legext'], [/leg curl/i, 'legcurl'], [/(hanging|knee).*(leg|knee|hip).*raise|hanging leg/i, 'legraise'],
  [/hip thrust|glute bridge|butt lift/i, 'bridge'], [/deadlift/i, 'hinge'], [/bodyweight squat/i, 'air'], [/goblet|dumbbell squat/i, 'goblet'], [/lunge|split squat|step.?up/i, 'lunge'], [/squat/i, 'squat'],
  [/face pull/i, 'facepull'], [/pulldown/i, 'pulldown'], [/pull-?ups?\b|chin-?up|pullups/i, 'pullup'], [/(seated|cable).*rows?\b/i, 'cablerow'], [/upright|inverted/i, ''], [/\brows?\b/i, 'row'],
  [/handstand|pike/i, ''], [/push-?ups?|pushups/i, 'pushup'], [/\bdips?\b/i, 'dip'], [/push-?down/i, 'pushdown'], [/overhead.*(extension|triceps)|triceps extension|french/i, 'overext'],
  [/(side|lateral).*(raise)|lateral raise/i, 'lateral'], [/front.*raise/i, 'raise'], [/wrist|preacher|concentration|spider|incline.*curl|lying.*curl/i, ''], [/curl/i, 'curl'],
  [/(shoulder|military|overhead|arnold|push) press/i, 'overhead'], [/incline|decline|cable|machine|leverage/i, ''], [/bench press|chest press|floor press/i, 'press'], [/crunch|sit-?up/i, 'crunch']];
const BAD = /stretch|smr|good morning|pull through|floor press|standing leg curl|parallel bars|one.?(arm|leg)|single|band|kneeling|throw|jump|hop|plyo|reverse crunch|air bike|snatch|clean|jerk|behind|lying|bent.?over.*(raise|extension)|cable.*(lateral|front|deadlift|curl.*(high|overhead))|(high|overhead) cable|seated|incline|decline|cross.?body|oblique|ball|frog|gorilla|jackknife|press sit|rope crunch|tuck|hands overhead|against|finger|machine|leverage|smith|suspended|ring dips|sled|prowler|\bcar\b|pistol|turkish|chair|sissy|overhead squat|hack|frankenstein|front.*squat|zercher|jefferson|plate movers|side (split|deadlift|plank|bridge)|one-arm|step.?up|upright|rear|pulley|straight.?arm|clock|elevated|off of|scapular|aqua|elliptical|stair|trail|bench (sprint|dip)|lunge (sprint|pass)|calf press|donkey|towel|bent-knee|halo|low cable|chest version|pullover|above head|over head|cable front|push press|push up to|renegade|shotgun|bodyweight mid|bench mid|hanging bar|rickshaw|front cable|rocky|car |to neck|two kettlebells/i;
const FINE = /^(seated cable rows?|lying leg curls?|standing calf raises?|dumbbell shoulder press|barbell shoulder press)$/i;
/** Only lifts the figure can show faithfully get one. Everything else keeps its photos. */
export const moveFor = (e: Pick<Ex, 'name' | 'cat'>): string | null => { if (e.cat === 'stretching' || (BAD.test(e.name) && !FINE.test(e.name.trim()))) return null; const r = RULES.find(([x]) => x.test(e.name)); return r?.[1] || null; };
const mid = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
/** Two-bone joint: returns the knee or elbow, and the end point pulled in when it is out of reach. */
export function joint(a: V, b: V, l1: number, l2: number, dir: number): { j: V; e: V } { let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 0.01; const m = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.5), l1 + l2 - 0.05); dx *= m / d; dy *= m / d; d = m; const q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q)) * dir; return { j: [a[0] + (dx * q) / d + (dy * h) / d, a[1] + (dy * q) / d - (dx * h) / d], e: [a[0] + dx, a[1] + dy] }; }
const shin = (x: { at: V; a: number; b: number }, k: number) => { const w = ((x.a + (x.b - x.a) * k) * Math.PI) / 180; return { j: x.at, e: [x.at[0] + SH * Math.cos(w), x.at[1] + SH * Math.sin(w)] as V }; };
export function pose(m: Move, k: number) {
  const { a, b } = m, hip = mid(a.hip, b.hip, k), t = ((a.lean + (b.lean - a.lean) * k) * Math.PI) / 180, up: V = [Math.sin(t), -Math.cos(t)], sh: V = [hip[0] + up[0] * T, hip[1] + up[1] * T];
  const along = (p: V, q: V): V => { if (!m.arc) return mid(p, q, k); const r1 = Math.hypot(...p), r2 = Math.hypot(...q), a1 = Math.atan2(p[1], p[0]), a2 = Math.atan2(q[1], q[0]), r = r1 + (r2 - r1) * k, w = a1 + (a2 - a1) * k; return [r * Math.cos(w), r * Math.sin(w)]; };
  const end = (p?: V, q?: V, o?: V) => (p && q ? (o ? ([o[0] + along(p, q)[0], o[1] + along(p, q)[1]] as V) : mid(p, q, k)) : undefined), ha = end(a.hand, b.hand, sh) ?? end(a.grip, b.grip)!, fo = end(a.foot, b.foot) ?? end(a.leg, b.leg, hip) ?? ([hip[0] + 6, 106] as V), lift = m.cyc ? Math.sin(Math.PI * k) * 9 : 0;
  const f2 = end(a.foot2, b.foot2); return { hip, sh, up, arm: joint(sh, ha, UA, FA, m.elbow ?? -1), leg: m.shin ? shin(m.shin, k) : joint(hip, fo, TH, SH, m.knee ?? 1), arm2: a.hand2 ? joint(sh, end(a.hand2, b.hand2, sh)!, UA, FA, -1) : null, leg2: f2 ? joint(hip, [f2[0], f2[1] - lift], TH, SH, 1) : null, heel: (a.heel ?? 0) + ((b.heel ?? 0) - (a.heel ?? 0)) * k };
}
const P = (...v: V[]) => 'M' + v.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
export function DemoFig({ m, k, b }: { m: Move; k: number; b: B }) {
  const s = pose(m, k), has = (p: Prop) => m.props?.includes(p), w = { fill: 'none', 'stroke-linecap': 'round' as const, 'stroke-linejoin': 'round' as const }, c = b.color, far = `color-mix(in oklab, ${c} 62%, black)`, cloth = `color-mix(in oklab, ${c} 42%, #17172a)`, H = s.arm.e, F = s.leg.e, head: V = [s.sh[0] + s.up[0] * 15, s.sh[1] + s.up[1] * 15], gear = 'var(--gear)', hs = 34;
  const over = H[1] < s.sh[1] - 12, limb = <path d={P(s.sh, s.arm.j, H)} stroke={`color-mix(in oklab, ${c} 66%, white)`} stroke-width="7" {...w} />;
  const shoe = (f: V, h = 0, col = cloth) => { const flat = f[1] > 96; return <path d={flat ? P([f[0] - 2, f[1] + 1], [f[0] + 6.500, f[1] + 2 + h * 5]) : P(f, [f[0] + 2, f[1] + 5])} stroke={col} stroke-width="6.500" {...w} />; };
  if (m.front) { const arms = [1, -1].map((d) => { const S: V = [80 + d * 9, s.sh[1] + 3], q = joint(S, [S[0] + d * (H[0] - s.sh[0]), S[1] + (H[1] - s.sh[1])], UA, FA, d); return { S, q, d }; }); return <g>{[1, -1].map((d) => <g key={d}><path d={P([80 + d * 5, 66], [80 + d * 8, 86], [80 + d * 9, 105])} stroke={c} stroke-width="9.500" {...w} /><path d={P([80 + d * 9, 107], [80 + d * 12, 108])} stroke={cloth} stroke-width="7" {...w} /></g>)}<path d={P([73, 41], [87, 41], [85, 63], [75, 63])} fill={c} stroke={c} stroke-width="9" stroke-linejoin="round" /><path d={P([75, 64], [85, 64])} stroke={cloth} stroke-width="12" {...w} />{arms.map(({ S, q, d }) => <g key={d}><path d={P(S, q.j, q.e)} stroke={`color-mix(in oklab, ${c} 66%, white)`} stroke-width="7" {...w} /><rect x={q.e[0] - 6} y={q.e[1] - 3} width="12" height="6" rx="2.500" fill={gear} /></g>)}<g transform={`translate(${80 - hs / 2} ${s.sh[1] - 31})`}><Buddy b={b} size={hs} still /></g></g>; }
  const bench = m.a.lean === 90 ? [30, 110] : [42, 92];
  return <g>
    {has('bar') && <g stroke={gear} stroke-width="4" {...w}><path d="M40 2H104" /><path d="M40 2V-9M104 2V-9" stroke-width="3" /></g>}{has('rails') && <g stroke={gear} stroke-width="4" {...w}><path d="M50 68H98M56 68V109M92 68V109" /></g>}
    {has('bench') && <g><rect x={bench[0]} y="85" width={bench[1] - bench[0]} height="6" rx="3" fill={gear} /><path d={`M${bench[0] + 9} 91V109M${bench[1] - 9} 91V109`} stroke={gear} stroke-width="4" {...w} /></g>}{has('seat') && <g><rect x={s.hip[0] - 14} y={m.a.hip[1] + 7} width="28" height="5" rx="2.500" fill={gear} /><path d={`M${m.a.hip[0]} ${m.a.hip[1] + 11}V109`} stroke={gear} stroke-width="4" {...w} /></g>}
    {has('cable') && m.cable && <path d={P(m.cable, H)} stroke={gear} stroke-width="1.800" {...w} />}{has('sled') && <path d={P([F[0] + 1, F[1] - 15], [F[0] + 15, F[1] + 6])} stroke={gear} stroke-width="5" {...w} />}{m.name === 'Seated row' && <path d={P([F[0] + 4, F[1] - 9], [F[0] + 8, 109])} stroke={gear} stroke-width="4" {...w} />}{has('sled') && <path d={P([22, 78], [44, 107], [66, 107])} stroke={gear} stroke-width="5" {...w} />}
    {s.leg2 && <g><path d={P(s.hip, s.leg2.j, s.leg2.e)} stroke={far} stroke-width="9" {...w} />{shoe(s.leg2.e, 0, '#17172a')}</g>}{s.arm2 && <path d={P(s.sh, s.arm2.j, s.arm2.e)} stroke={far} stroke-width="6.500" {...w} />}
    <path d={P(s.hip, s.leg.j, F)} stroke={c} stroke-width="9.500" {...w} />{has('sled') ? null : shoe(F, s.heel)}
    <path d={P(s.hip, s.sh)} stroke={c} stroke-width="15" {...w} /><path d={P(s.hip, mid(s.hip, s.leg.j, 0.42))} stroke={cloth} stroke-width="12" {...w} />
    {over && limb}<g transform={`translate(${(head[0] - hs / 2).toFixed(1)} ${(head[1] - hs / 2).toFixed(1)}) rotate(${(Math.abs(m.a.lean) > 60 ? Math.max(-38, Math.min(38, (Math.atan2(s.up[0], -s.up[1]) * 180) / Math.PI * 0.4)) : 0).toFixed(1)} ${hs / 2} ${hs / 2})`}><Buddy b={b} size={hs} still /></g>
    {has('plate') && (m.name === 'Squat' ? <circle cx={s.sh[0] - 3} cy={s.sh[1] - 1} r="12" fill="none" stroke={gear} stroke-width="5" /> : <circle cx={H[0]} cy={H[1]} r="10.500" fill="none" stroke={gear} stroke-width="5" />)}
    {!over && limb}{has('plate') && <circle cx={m.name === 'Squat' ? s.sh[0] - 3 : H[0]} cy={m.name === 'Squat' ? s.sh[1] - 1 : H[1]} r="2.600" fill={gear} />}{has('bells') && <rect x={H[0] - 7} y={H[1] - 3.500} width="14" height="7" rx="3" fill={gear} />}
  </g>;
}
export function Demo({ id, b, name }: { id: string; b: B; name: string }) {
  const m = MOVES[id], [on, so] = useState(!still()), [k, sk] = useState(0), t = useRef(0);
  useEffect(() => { if (!on) return; let h = 0, last = performance.now(); const z = m.slow ?? 1, D = m.cyc ? [0.7, 0, 0.7, 0] : [1.15, 0.25, 0.85, 0.4], L = D.reduce((x, y) => x + y) * z, ease = (x: number) => (m.cyc ? x : x * x * (3 - 2 * x)); const go = (n: number) => { t.current = (t.current + Math.min(0.1, (n - last) / 1000)) % L; last = n; const x = t.current / z; sk(x < D[0] ? ease(x / D[0]) : x < D[0] + D[1] ? 1 : x < D[0] + D[1] + D[2] ? 1 - ease((x - D[0] - D[1]) / D[2]) : 0); h = requestAnimationFrame(go); }; h = requestAnimationFrame(go); return () => cancelAnimationFrame(h); }, [on, id]);
  return <div class="card demo"><svg viewBox="8 -14 150 130" role="img" aria-label={`${b.name || 'Your buddy'} showing the ${m.name.toLowerCase()} movement`}><path d="M14 112H152" stroke="var(--line)" stroke-width="3" stroke-linecap="round" /><DemoFig m={m} k={k} b={b} /></svg><button class="ib" aria-label={on ? 'Pause the demo' : 'Play the demo'} onClick={() => so(!on)}><Icon n={on ? 'pause' : 'play'} size={20} /></button><p class="s sub">{b.name || 'Your buddy'} shows the basic {m.name.toLowerCase()} path. Follow the photo and steps for exact form on {name}.</p></div>;
}
