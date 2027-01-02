import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { S, blank, day, newDay, today } from '../src/lib/store';
import type { Program, Session } from '../src/lib/types';
import { dateOf, dayOf } from '../src/lib/util';
import { dueOn, moveTo, plannedOn, skipIt, upNext, type Planned } from '../src/lib/schedule';
import { logged, putProgram } from '../src/lib/training';
import { arrange, display, habits, isOn, mark, marksOf, putTracker, sayValue, shown, toggleMark, trackerOf, turn, valueOn, weekCount, weeksKept } from '../src/lib/trackers';
import { buddyLine, tips } from '../src/lib/insight';

const it1 = { name: 'Row', sets: 3, reps: '8', rest: 60, kg: 0 };
const P = (wd?: number[][]): Program => ({ id: 'p', name: 'Plan', next: 0, since: wd ? '2027-01-01' : undefined, days: ['A', 'B', 'C'].map((n, i) => ({ id: n, name: n, items: [it1], ...(wd ? { wd: wd[i] } : {}) })) });
const go = (d: string, h = 12) => { const t = dateOf(d); t.setHours(h); vi.setSystemTime(t); newDay(); };
const did = (on: string, di: number): Session => { const s = +dateOf(on); return { id: on + di, start: s, end: s + 36e5, name: 'ABC'[di], programId: 'p', dayIdx: di, items: [] }; };
const say = () => { const u = dueOn(today.value); return 'd' in u ? `${u.state} ${u.d.name}` : u.state; };
beforeEach(() => { vi.useFakeTimers(); go('2027-01-04'); S.value = { ...blank(), programs: [P([[1], [3], [5]])], active: 'p' }; day.value = today.value; }); // a Monday
afterEach(() => vi.useRealTimers());

describe('the workout on Today', () => {
  it('stays until it is done', () => { expect(say()).toBe('due A'); go('2027-01-04', 23); expect(say()).toBe('due A'); S.value = structuredClone(S.value); expect(say()).toBe('due A'); S.value = { ...S.value, sessions: [did('2027-01-04', 0)] }; expect(say()).toBe('done A'); });
  it('an unrelated workout does not clear it', () => { S.value = { ...S.value, sessions: [{ ...did('2027-01-04', 0), programId: undefined, name: 'Swim' }] }; expect(say()).toBe('due A'); });
  it('offers a missed day once and then lets it go', () => { go('2027-01-05'); expect(say()).toBe('missed A'); skipIt(dueOn(today.value) as Planned); expect(dueOn(today.value).state).toBe('rest'); go('2027-01-06'); expect(say()).toBe('due B'); });
  it('a missed day done late is settled', () => { go('2027-01-05'); S.value = { ...S.value, sessions: [did('2027-01-05', 0)] }; expect(say()).toBe('done A'); go('2027-01-07'); expect(say()).toBe('missed B'); });
  it('moves to another day and is due there', () => { moveTo(dueOn(today.value) as Planned, '2027-01-05'); expect(dueOn(today.value).state).toBe('rest'); expect(upNext()).toBe(0); go('2027-01-05'); expect(say()).toBe('due A'); moveTo(dueOn(today.value) as Planned, '2027-01-07'); expect(dueOn(today.value).state).not.toBe('due'); go('2027-01-07'); expect(say()).toBe('due A'); });
  it('never counts days before the plan began', () => { S.value = { ...S.value, programs: [{ ...P([[1], [3], [5]]), since: '2027-01-05' }] }; go('2027-01-05'); expect(dueOn(today.value).state).toBe('rest'); putProgram({ ...P([[1], [], []]), id: 'q', since: undefined }); expect(S.value.programs[1].since).toBe('2027-01-05'); });
  it('plans in any order wait every day until the week is full', () => {
    S.value = { ...S.value, programs: [P()] }; expect(say()).toBe('due A'); go('2027-01-05'); expect(say()).toBe('due A'); moveTo(dueOn(today.value) as Planned, '2027-01-06'); expect(dueOn(today.value).state).toBe('rest'); go('2027-01-06'); expect(say()).toBe('due A'); skipIt(dueOn(today.value) as Planned); expect(say()).toBe('due B');
    S.value = { ...S.value, sessions: [did('2027-01-04', 0), did('2027-01-05', 1), did('2027-01-06', 2)] }; expect(say()).toBe('done C'); go('2027-01-07'); expect(say()).toBe('week'); go('2027-01-11'); expect(dueOn(today.value).state).toBe('due');
  });
  it('a quick log counts as done', () => { const p = S.value.programs[0]; S.value = { ...S.value, sessions: [logged({ plan: p, di: 0, name: '', start: Date.now() })] }; expect(say()).toBe('done A'); });
  it('handles two workouts on one day', () => { S.value = { ...S.value, programs: [P([[1], [1], []])] }; expect(plannedOn(S.value.programs[0], today.value)).toHaveLength(2); S.value = { ...S.value, sessions: [did('2027-01-04', 0)] }; expect(say()).toBe('due B'); });
});

describe('choosing what to see', () => {
  it('starts with everything 0.2.0 had and nothing extra', () => { expect(shown.value.map((f) => f.id)).toEqual(['train', 'cal', 'macros', 'steps', 'water', 'sleep', 'fast', 'weight', 'tips', 'digest']); });
  it('hides, brings back and reorders without deleting', () => { S.value = { ...S.value, water: { [dayOf()]: 500 } }; turn('water', false); expect(isOn('water')).toBe(false); expect(shown.value.some((f) => f.id === 'water')).toBe(false); expect(S.value.water[dayOf()]).toBe(500); turn('water', true); expect(isOn('water')).toBe(true); const ids = shown.value.map((f) => f.id).reverse(); arrange(ids); expect(shown.value.map((f) => f.id)).toEqual(ids); turn('mood', true); const now = shown.value.map((f) => f.id); expect(now[now.indexOf('mood') + 1]).toBe('digest'); expect(now).toHaveLength(ids.length + 1); });
  it('a hidden thing gives no tips and no lines', () => { go('2027-01-04', 18); S.value = { ...S.value, steps: { [dayOf()]: { n: 500 } as any } }; expect(tips(dayOf()).some((t) => t.id === 'steps')).toBe(true); turn('steps', false); expect(tips(dayOf()).some((t) => t.id === 'steps')).toBe(false); expect(buddyLine(dayOf()).text).toMatch(/eaten/); turn('cal', false); expect(buddyLine(dayOf()).text).not.toMatch(/eaten|calories|breakfast/); });
});

describe('measuring things', () => {
  const d = '2027-01-04';
  it('adds up, averages or keeps the latest', () => { const c = trackerOf('caffeine')!, w = trackerOf('waist')!, b = trackerOf('bp')!; mark(c, d, 80); mark(c, d, 120); expect(valueOn(c, d)).toBe(200); mark(w, d, 90); mark(w, d, 89); expect(valueOn(w, d)).toBe(89); expect(marksOf('waist')).toHaveLength(1); mark(b, d, 121, { v2: 79 }); mark(b, d, 118, { v2: 76 }); expect(marksOf('bp')).toHaveLength(2); expect(sayValue(b, marksOf('bp')[1])).toBe('118/76'); });
  it('shows the person\'s units and stores one', () => { S.value = { ...S.value, profile: { ...S.value.profile, units: 'us' } }; const w = display(trackerOf('waist')!); expect(w.unit).toBe('in'); expect(w.to(w.from(35))).toBeCloseTo(35); expect(display(trackerOf('temp')!).to(37)).toBeCloseTo(98.6); S.value = { ...S.value, profile: { ...S.value.profile, units: 'metric' } }; expect(display(trackerOf('glucose')!).to(90)).toBeCloseTo(5, 1); });
  it('counts habits by week and never resets for one missed day', () => { const h = { id: 'h', name: 'Stretch', kind: 'yes' as const, group: 'habits' as const, goal: 2 }; putTracker(h); for (const x of ['2026-12-21', '2026-12-23', '2026-12-28', '2027-01-01', '2027-01-04']) toggleMark(h, x); expect(habits()).toHaveLength(1); expect(weekCount(h, d)).toBe(1); expect(weeksKept(h, d)).toBe(2); toggleMark(h, d); expect(weekCount(h, d)).toBe(0); });
});
