import type { Buddy as B } from '../lib/types';
import { useRef } from 'preact/hooks';
import { useReact } from './motion';
export const SPECIES: [string, string, string][] = [['wolf', 'Wolf', '#7c8cff'], ['dog', 'Dog', '#e0a060'], ['cat', 'Cat', '#ff9d5c'], ['bear', 'Bear', '#a9795a'], ['bunny', 'Bunny', '#f6a5c0'], ['fox', 'Fox', '#f2703f'], ['panda', 'Panda', '#4b4f5c'], ['koala', 'Koala', '#8fa3b5'], ['frog', 'Frog', '#57bf6c'], ['penguin', 'Penguin', '#4a7bd0'], ['dragon', 'Dragon', '#35b8a6'], ['blob', 'Blob', '#9a7bff']];
export const COLORS = ['#7c8cff', '#4a90f0', '#35b8a6', '#57bf6c', '#f2b632', '#ff9d5c', '#f2703f', '#ef5b74', '#f6a5c0', '#b07cf0', '#a9795a', '#8fa3b5', '#4b4f5c'];
export const WEAR: [string, string][] = [['none', 'Nothing'], ['headband', 'Headband'], ['glasses', 'Glasses'], ['scarf', 'Scarf'], ['cap', 'Cap'], ['bow', 'Bow'], ['headphones', 'Headphones'], ['crown', 'Crown']];
export type Mood = 'happy' | 'sleepy' | 'proud' | 'hungry' | 'strong' | 'calm' | 'thinking';
const mix = (c: string, w: string, p: number) => `color-mix(in oklab, ${c} ${p}%, ${w})`;
export const Paw = ({ x, c, line }: { x: number; c: string; line: string }) => <g><ellipse cx={x} cy="102" rx="11" ry="10" fill={c} stroke={line} stroke-width="2.400" /><path d={`M${x - 3.5} 93.500v5M${x + 3.5} 93.500v5`} stroke={line} stroke-width="2.400" stroke-linecap="round" /></g>;
export function Buddy({ b, mood: wanted = 'happy', size = 96, still, wave }: { b: B; mood?: Mood; size?: number; still?: boolean; wave?: boolean }) {
  const { ref: act, face, busy } = useReact(!still), held = useRef(wanted);
  // A reaction keeps the mood it started with, so a new line of speech can never cut it short.
  if (!busy) held.current = wanted;
  const mood = held.current;
  const s = b.species, c = b.color, hi = mix(c, 'white', 82), lo = mix(c, 'black', 80), pale = mix(c, 'white', 22), ink = '#23222b', panda = s === 'panda', pen = s === 'penguin', body = panda ? '#fbfbfd' : c;
  const two = (d: string, fill: string, k = 0) => <g key={k}><path d={d} fill={fill} /><path d={d} fill={fill} transform="matrix(-1 0 0 1 120 0)" /></g>;
  /** Like `two`, but each ear can move on its own. */
  const ear = (d: string, fill: string, k = 0) => <g key={k}><g class="bd-el"><path d={d} fill={fill} /></g><g class="bd-er"><path d={d} fill={fill} transform="matrix(-1 0 0 1 120 0)" /></g></g>;
  const ears = () => {
    switch (s) {
      case 'wolf': return [ear('M22 52C19 33 22 15 28 9c9 3 20 13 25 25z', c, 1), ear('M28 40C26 29 27 21 30 17c6 3 12 9 15 17z', pale, 2)];
      case 'fox': return [ear('M17 54C13 32 15 13 21 6c12 4 25 17 31 30z', c, 1), ear('M22 28C20 17 20 10 21 6c8 3 15 9 21 16z', ink, 2)];
      case 'cat': return [ear('M21 50C19 36 21 22 26 16c9 3 18 10 23 20z', c, 1), ear('M27 41c-1-8 0-13 2-16 6 3 10 7 13 12z', '#ffb3c0', 2)];
      case 'dog': return [ear('M30 32C17 27 7 36 7 54c0 15 6 25 13 25 8 0 12-14 13-30z', lo, 1)];
      case 'bear': case 'panda': return [ear('M17 38a14 14 0 1 1 27-7z', panda ? c : c, 1), ...(panda ? [] : [ear('M23 36a8 8 0 1 1 15-5z', pale, 2)])];
      case 'koala': return [ear('M9 46a18 18 0 1 1 35-9c0 12-8 22-18 22S10 54 9 46z', c, 1), ear('M15 45a11 11 0 1 1 21-5c0 7-5 13-11 13s-9-3-10-8z', '#ffd0da', 2)];
      case 'bunny': return [ear('M36 40C25 24 24 2 34 0c11-1 19 18 20 36z', c, 1), ear('M39 34C33 22 32 8 36 7c6 0 10 14 11 26z', '#ffd3de', 2)];
      case 'frog': return [two('M23 40a15 15 0 1 1 29-3z', c, 1)];
      case 'dragon': return [ear('M31 30C27 18 30 8 37 4c1 9 6 14 12 22z', pale, 1), ear('M19 62C8 58 3 48 3 40c8 1 15 5 19 11z', lo, 2), <path key="3" d="M60 10c5 4 7 9 7 15H53c0-6 2-11 7-15z" fill={lo} />];
      case 'blob': return [<g key="1" class="bd-el"><path d="M60 27V13" stroke={c} stroke-width="5" stroke-linecap="round" /><circle cx="60" cy="10" r="6.5" fill={hi} /></g>];
      default: return [];
    }
  };
  const ey = s === 'frog' ? 33 : 66, ex = s === 'frog' ? 38 : 42, closed = face ? face === 'closed' : mood === 'sleepy', joy = face ? face === 'joy' || face === 'laugh' : mood === 'proud' || mood === 'strong';
  const eye = (x: number) => face === 'dizzy' ? <path class="bd-sw" style={{ transformOrigin: `${x}px ${ey}px` }} d={`M${x} ${ey}c2-2 4 1 2 3s-7 1-7-3 5-8 9-5 4 10 0 12`} stroke={panda ? '#fff' : ink} stroke-width="2.4" fill="none" stroke-linecap="round" /> : face === 'wide' ? <g><circle cx={x} cy={ey} r="8" fill={ink} /><circle cx={x + 2.4} cy={ey - 2.8} r="2.8" fill="#fff" /><circle cx={x - 2.6} cy={ey + 2.6} r="1.3" fill="#fff" /></g> : face === 'wink' && x < 60 ? <path d={`M${x - 6} ${ey + 1}q6-6 12 0`} stroke={ink} stroke-width="3.6" fill="none" stroke-linecap="round" /> : closed ? <path d={`M${x - 6} ${ey}q6 5 12 0`} stroke={ink} stroke-width="3.4" fill="none" stroke-linecap="round" /> : joy ? <path d={`M${x - 6} ${ey + 2}q6-8 12 0`} stroke={ink} stroke-width="3.6" fill="none" stroke-linecap="round" /> : <g class="bd-eye"><ellipse cx={x} cy={ey} rx="5.2" ry="6.2" fill={ink} /><circle cx={x + (mood === 'thinking' ? 1.6 : 1.8)} cy={ey - 2.4} r="1.9" fill="#fff" /></g>;
  const nosy = ['wolf', 'dog', 'bear', 'fox', 'panda', 'cat', 'bunny'].includes(s), my = s === 'frog' ? 66 : 84;
  return (
    <svg class={`bd ${still ? '' : 'bd-live m-' + mood}`} width={size} height={size} viewBox="0 -4 120 124" role="img" aria-label={b.name || 'Your buddy'}>
      <g class="bd-act" ref={act} style={s === 'frog' ? '--eo:-32px' : undefined}>{wave && <g class="bd-paw"><ellipse cx="106" cy="58" rx="11" ry="14" fill={lo} /><circle cx="106" cy="52" r="4.500" fill={pale} /></g>}<g class="bd-body">
        <g class="bd-ears">{ears()}</g>
        <path d="M60 24c33 0 47 20 47 47 0 28-17 41-47 41S13 99 13 71c0-27 14-47 47-47z" fill={body} />
        <path d="M60 24c33 0 47 20 47 47 0 28-17 41-47 41S13 99 13 71c0-27 14-47 47-47z" fill="url(#bdsh)" />
        {(s === 'wolf' || s === 'fox') && <path d="M13.500 77C22 72 34 74 42 82c6 5 12 7 18 7s12-2 18-7c8-8 20-10 28.500-5-2 24-18 35-46.500 35S15.500 101 13.500 77z" fill={s === 'fox' ? '#fff8f2' : pale} />}
        {s === 'dog' && <path d="M73 27c20 4 32 18 34 40-7 9-19 13-27 7-9-7-15-30-7-47z" fill={lo} opacity=".55" />}
        {['dog', 'bear', 'koala', 'blob', 'dragon', 'bunny', 'cat'].includes(s) && <ellipse cx="60" cy="87" rx={s === 'blob' ? 0 : 21} ry="15" fill={pale} />}
        {pen && <path d="M60 46c9-11 31-9 34 12 3 22-5 52-34 52S23 80 26 58c3-21 25-23 34-12z" fill="#fff" />}
        {s === 'frog' && <ellipse cx="60" cy="92" rx="31" ry="18" fill={pale} />}
        {panda && two('M29 70c-3-10 4-20 14-19 9 2 11 12 6 19-5 8-17 9-20 0z', c)}
        {s === 'cat' && <g stroke={lo} stroke-width="3.400" stroke-linecap="round" opacity=".7"><path d="M60 29v11M50 31l2 8M70 31l-2 8" /></g>}
        {s === 'frog' && <><circle cx="38" cy="33" r="11" fill="#fff" /><circle cx="82" cy="33" r="11" fill="#fff" /></>}
        {panda && !closed && !joy && !(face && face !== 'wink') ? <g class="bd-eye">{[42, 78].map((x) => <g key={x}><circle cx={x} cy="66" r="6" fill="#fff" /><circle cx={x} cy="66" r="4" fill={ink} /><circle cx={x + 1.3} cy="64.500" r="1.400" fill="#fff" /></g>)}</g> : panda && face !== 'dizzy' && face !== 'wide' ? <g stroke="#fff">{[42, 78].map((x) => <path key={x} d={closed ? `M${x - 6} 66q6 5 12 0` : `M${x - 6} 68q6-8 12 0`} stroke-width="3.400" fill="none" stroke-linecap="round" />)}</g> : <g class="bd-look">{eye(ex)}{eye(120 - ex)}</g>}
        {nosy && <path d={s === 'bunny' || s === 'cat' ? 'M56 78h8c1 3-2 6-4 6s-5-3-4-6z' : 'M53 76c3-3 11-3 14 0 1 5-4 8-7 8s-8-3-7-8z'} fill={s === 'bunny' || s === 'cat' ? '#ef7d93' : ink} />}
        {s === 'koala' && <rect x="52" y="68" width="16" height="20" rx="8" fill={ink} />}
        {pen && <path class="bd-mouth" d="M50 76q10-7 20 0-3 10-10 10t-10-10z" fill="#ffad33" />}
        {!pen && <g class="bd-mouth">{mood === 'hungry' || face === 'laugh' || face === 'wide' ? <path d={`M52 ${my + 4}q8 3 16 0c0 9-4 12-8 12s-8-3-8-12z`} fill="#8d2f3f" /> : <path d={nosy || s === 'koala' ? `M51 ${my + 6}q4.500 5 9 0q4.500 5 9 0` : `M49 ${my}q11 ${joy ? 12 : 8} 22 0`} stroke={ink} stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round" />}</g>}
        <g fill="#ff6f8d" opacity=".32"><ellipse cx="29" cy="82" rx="6.500" ry="4" /><ellipse cx="91" cy="82" rx="6.500" ry="4" /></g>
        {(b.wear === 'headband' || (mood === 'strong' && b.wear === 'none')) && <><path d="M17 53C28 42 42 38 60 38s32 4 43 15l-3.500 9C90 53 76 49 60 49s-30 4-39.500 13z" fill="#ef4256" /><path d="M22 55C33 46 45 43 60 43s27 3 38 12" stroke="#fff" stroke-width="2.400" fill="none" opacity=".85" /></>}
        {b.wear === 'glasses' && <g stroke={ink} stroke-width="3" fill="rgba(255,255,255,.28)"><circle cx="42" cy="66" r="12" /><circle cx="78" cy="66" r="12" /><path d="M54 65q6-4 12 0" fill="none" /></g>}
        {b.wear === 'scarf' && <><path d="M17 93c12 9 27 12 43 12s31-3 43-12l3 9c-12 10-28 14-46 14s-34-4-46-14z" fill="#ef4256" /><path d="M80 108l14-3 3 15-12 1z" fill="#cf3247" /></>}
        {b.wear === 'cap' && <><path d="M24 43c2-18 18-27 36-27s34 9 36 27c-10-5-23-7-36-7s-26 2-36 7z" fill="#2f6fed" /><path d="M60 36c20 0 43 4 53 15-9 2-22-1-32-4-8-2-14-3-21-3z" fill="#1d4fb8" /><circle cx="60" cy="16" r="3.400" fill="#1d4fb8" /></>}
        {b.wear === 'bow' && <g transform="translate(84 30) rotate(18)"><path d="M0 0c-6-10-17-10-17-1S-6 9 0 0c6 9 17 9 17 1S6-10 0 0z" fill="#ff5c8d" /><circle r="4.200" fill="#d93a6c" /></g>}
        {b.wear === 'headphones' && <><path d="M14 66C10 30 32 13 60 13s50 17 46 53" stroke={ink} stroke-width="6" fill="none" stroke-linecap="round" /><rect x="5" y="56" width="15" height="27" rx="7.500" fill="#ef4256" /><rect x="100" y="56" width="15" height="27" rx="7.500" fill="#ef4256" /></>}
        {b.wear === 'crown' && <path d="M38 31l-4-23 13 10L60 3l13 15 13-10-4 23c-14-5-30-5-44 0z" fill="#ffc53d" stroke="#e39a00" stroke-width="2" stroke-linejoin="round" />}
      </g>{!still && <><g class="bd-pl"><Paw x={36} c={hi} line={lo} /></g><g class="bd-pr"><Paw x={84} c={hi} line={lo} /></g></>}</g>
      {closed && !still && !face && <g class="bd-z" fill="var(--sub)" font-weight="800" font-size="15"><text x="100" y="26">z</text><text x="109" y="14" font-size="11">z</text></g>}
      <defs><radialGradient id="bdsh" cx=".36" cy=".22" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".34" /><stop offset=".55" stop-color="#fff" stop-opacity="0" /><stop offset="1" stop-color="#000" stop-opacity=".13" /></radialGradient></defs>
    </svg>
  );
}
