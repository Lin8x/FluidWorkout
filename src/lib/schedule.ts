import { S, set, today } from './store';
import type { PDay, Program, Session } from './types';
import { addDays, dateOf, dayOf, weekOf } from './util';
import { activePlan, ended } from './training';

export interface Planned { p: Program; di: number; d: PDay; /** The date it was first planned for. */ day: string }
export type Due = { state: 'none' } | { state: 'rest'; p: Program; next?: Planned & { on: string } } | { state: 'week'; p: Program } | (Planned & { state: 'due' | 'missed' }) | (Planned & { state: 'done'; x: Session });

const weekday = (d: string) => dateOf(d).getDay();
export const onWeekdays = (p: Program) => p.days.some((d) => d.wd?.length);
/** Was this plan day done between two dates? Names are compared too, because days can be reordered later. */
export const doneBetween = (p: Program, di: number, from: string, to: string) => ended().find((x) => { const on = dayOf(x.start); return x.programId === p.id && on >= from && on <= to && (x.name === p.days[di].name || (x.dayIdx === di && !p.days.some((y) => y.name === x.name))); });
/** What the plan puts on a date, with skipped and moved days worked in. */
export function plannedOn(p: Program, on: string): Planned[] {
  if (p.since && on < p.since) return [];
  const m = S.value.moved, out: Planned[] = [];
  p.days.forEach((d, di) => {
    if (!d.items.length) return;
    if (d.wd?.includes(weekday(on)) && !m.some((x) => x.id === d.id && x.day === on)) out.push({ p, di, d, day: on });
    for (const x of m) if (x.id === d.id && x.to === on) out.push({ p, di, d, day: x.day });
  });
  return out;
}
/** What the Today screen should say about training on a date. Nothing here depends on timers, so a restart changes nothing. */
export function dueOn(on: string): Due {
  const p = activePlan(); if (!p || !p.days.some((d) => d.items.length)) return { state: 'none' };
  if (onWeekdays(p)) {
    const all = plannedOn(p, on), open = all.find((x) => !doneBetween(p, x.di, x.day, on)); if (open) return { ...open, state: 'due' };
    if (all.length) { const last = all[all.length - 1]; return { ...last, state: 'done', x: doneBetween(p, last.di, last.day, on)! }; }
    const extra = ended().find((x) => x.programId === p.id && dayOf(x.start) === on && x.dayIdx != null && p.days[x.dayIdx]); if (extra) return { state: 'done', p, di: extra.dayIdx!, d: p.days[extra.dayIdx!], day: on, x: extra };
    // Only the latest planned day is ever offered again. Once that one is settled, nothing older comes back.
    if (on === today.value) for (let i = 0; i <= 6; i++) { const day = addDays(on, -i), l = i ? plannedOn(p, day) : [], miss = l.find((x) => !doneBetween(p, x.di, x.day, on)); if (miss) return { ...miss, state: 'missed' }; if (l.length || S.value.moved.some((x) => x.day === day && p.days.some((d) => d.id === x.id))) break; }
    for (let i = 1; i <= 14; i++) { const day = addDays(on, i), n = plannedOn(p, day)[0]; if (n) return { state: 'rest', p, next: { ...n, on: day } }; }
    return { state: 'rest', p };
  }
  const mine = ended().filter((x) => x.programId === p.id), now = mine.find((x) => dayOf(x.start) === on);
  if (now) { const di = now.dayIdx != null && p.days[now.dayIdx] ? now.dayIdx : 0; return { state: 'done', p, di, d: p.days[di], day: on, x: now }; }
  if (on !== today.value) return { state: 'none' };
  const w = weekOf(on); if (mine.filter((x) => w.includes(dayOf(x.start))).length >= p.days.length) return { state: 'week', p };
  let di = p.next % p.days.length; for (let k = 0; k < p.days.length && !p.days[di].items.length; k++) di = (di + 1) % p.days.length;
  return S.value.moved.some((x) => x.id === 'flex' && x.day === on) ? { state: 'rest', p, next: { p, di, d: p.days[di], day: on, on: addDays(on, 1) } } : { state: 'due', p, di, d: p.days[di], day: on };
}
/** The plan day to show first on the Train tab. */
export const upNext = (): number => { const u = dueOn(today.value); return u.state === 'due' || u.state === 'missed' ? u.di : u.state === 'rest' && u.next ? u.next.di : activePlan()?.next ?? 0; };
const keep = (id: string, day: string, to?: string) => set((s) => ({ moved: [...s.moved.filter((x) => !(x.id === id && x.day === day)), { id, day, ...(to ? { to } : {}) }].slice(-200) }));
export const moveTo = (x: Planned, to: string) => (onWeekdays(x.p) ? keep(x.d.id, x.day, to) : keep('flex', x.day));
/** Let a planned day go. A plan in any order moves on to its next day. */
export const skipIt = (x: Planned) => { if (onWeekdays(x.p)) keep(x.d.id, x.day); else set((s) => ({ programs: s.programs.map((p) => (p.id === x.p.id ? { ...p, next: (x.di + 1) % p.days.length } : p)) })); };
