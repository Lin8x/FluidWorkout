import { useRef, useState } from 'preact/hooks';
import { byDay, day, today } from '../lib/store';
import { addDays, dateOf, dayOf, fmtDay, weekOf } from '../lib/util';
import { Icon, Sheet, close, open, registry } from './kit';
import { still } from './motion';

const monthOf = (d: string) => d.slice(0, 7) + '-01';
const shift = (m: string, n: number) => { const d = dateOf(m); d.setMonth(d.getMonth() + n, 1); return dayOf(d); };
/** One month of days. `mark` says how strongly a day is filled, from 0 to 1. */
export function Month({ at, mark, pick, sel, max, label }: { at: string; mark: (d: string) => number; pick?: (d: string) => void; sel?: string; max?: string; label: (d: string) => string }) {
  const first = weekOf(at)[0], days = Array.from({ length: 42 }, (_, i) => addDays(first, i)), rows = days.slice(0, days.slice(35).some((d) => monthOf(d) === at) ? 42 : days.slice(28).some((d) => monthOf(d) === at) ? 35 : 28);
  return <div class="mon" role="group" aria-label={fmtDay(at, { month: 'long', year: 'numeric' })}>{weekOf(first).map((d) => <span class="xs sub b ctr" key={d} aria-hidden="true">{fmtDay(d, { weekday: 'short' }).slice(0, 2)}</span>)}
    {rows.map((d) => { if (monthOf(d) !== at) return <span key={d} />; const m = mark(d), c = `dy ${m > 0 ? 'has' : ''} ${d === today.value ? 'now' : ''} ${d === sel ? 'sel' : ''}`, st = m > 0 ? { '--m': `${Math.round(18 + m * 62)}%` } as any : undefined, n = dateOf(d).getDate(); return pick ? <button key={d} class={c} style={st} disabled={!!max && d > max} aria-pressed={d === sel} aria-label={label(d)} onClick={() => pick(d)}>{n}</button> : <span key={d} class={c} style={st} role="img" aria-label={label(d)}>{n}</span>; })}</div>;
}
export const MonthNav = ({ at, set, max }: { at: string; set: (m: string) => void; max?: string }) => <div class="row btw"><button class="ib p" aria-label="Month before" onClick={() => set(shift(at, -1))}><Icon n="back" size={20} /></button><b aria-live="polite">{fmtDay(at, { month: 'long', year: 'numeric' })}</b><button class="ib p" aria-label="Month after" disabled={!!max && shift(at, 1) > max} onClick={() => set(shift(at, 1))}><Icon n="next" size={20} /></button></div>;
registry.calendar = ({ at, pick, title, max }: { at: string; pick: (d: string) => void; title?: string; max?: string }) => {
  const [m, sm] = useState(monthOf(at));
  return <Sheet title={title ?? 'Go to a day'} foot={at !== today.value && !title ? <button class="btn" onClick={() => { close(); pick(today.value); }}>Back to today</button> : undefined}><MonthNav at={m} set={sm} max={max} /><Month at={m} sel={at} max={max} mark={(d) => (byDay.value.has(d) ? 0.25 : 0)} pick={(d) => { close(); pick(d); }} label={(d) => `${fmtDay(d)}${byDay.value.has(d) ? ', food logged' : ''}`} /></Sheet>;
};

/** The week around the chosen day. Swipe for other weeks, tap the date for a calendar. */
export function DayStrip() {
  const d = day.value, w = weekOf(d), row = useRef<HTMLDivElement>(null), from = useRef<{ x: number; y: number } | null>(null), swiped = useRef(false), last = addDays(today.value, 7);
  const move = (n: number) => { const to = addDays(d, 7 * n); if (weekOf(to)[0] > last) return; day.value = n > 0 && to > today.value && d <= today.value && weekOf(to).includes(today.value) ? today.value : to; if (!still()) row.current?.animate([{ transform: `translateX(${n * 60}px)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'ease-out' }); };
  const drag = (x: number) => { if (row.current) row.current.style.transform = x ? `translateX(${x}px)` : ''; };
  return <div><div class="row btw" style="margin:-4px 0 6px;min-height:44px"><button class="link" style="color:var(--ink)" aria-label={`${d === today.value ? 'Today' : fmtDay(d)}. Open the calendar`} onClick={() => open('calendar', { at: d, max: last, pick: (x: string) => (day.value = x) })}>{fmtDay(d, { weekday: 'long', month: 'short', day: 'numeric' })}<Icon n="down" size={17} /></button>{d !== today.value && <button class="chip on" onClick={() => (day.value = today.value)}><Icon n={d > today.value ? 'back' : 'next'} size={16} />Back to today</button>}</div>
    <div class="wk" ref={row} style="touch-action:pan-y" onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY }; swiped.current = false; }}
      onPointerMove={(e) => { const f = from.current; if (!f) return; const x = e.clientX - f.x; if (Math.abs(x) > 12 && Math.abs(x) > Math.abs(e.clientY - f.y)) { swiped.current = true; drag(x * 0.6); } }}
      onPointerUp={(e) => { const f = from.current; from.current = null; drag(0); if (f && swiped.current && Math.abs(e.clientX - f.x) > 45) move(e.clientX < f.x ? 1 : -1); }} onPointerCancel={() => { from.current = null; drag(0); }} onPointerLeave={() => { if (!swiped.current) from.current = null; }}>
      {w.map((x) => <button key={x} class={`${x === d ? 'on' : ''} ${byDay.value.has(x) ? 'lg' : ''}`} aria-pressed={x === d} aria-label={`${fmtDay(x)}${x === today.value ? ', today' : ''}${byDay.value.has(x) ? ', food logged' : ''}`} onClick={() => { if (!swiped.current) day.value = x; }}>{fmtDay(x, { weekday: 'short' }).slice(0, 2)}<span class="num">{dateOf(x).getDate()}</span></button>)}</div></div>;
}
