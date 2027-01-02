import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { petting, noRepeat, REST_MS, HOLD_MS, type PetState } from '../src/lib/petting';
import { PET_ACTS, PET_WORDS, REACTIONS, lasts } from '../src/ui/reactions';

describe('petting', () => {
  let now: PetState | null, played: string[], stopped: number, p: ReturnType<typeof petting>;
  beforeEach(() => { vi.useFakeTimers(); now = null; played = []; stopped = 0; p = petting({ reactions: PET_ACTS, words: PET_WORDS, lasts, play: (k) => played.push(k), stop: () => stopped++, change: (s) => (now = s) }); });
  afterEach(() => vi.useRealTimers());
  it('comes to rest only after the reaction has ended and a short pause', () => { p.tap(); const ms = lasts(played[0]); vi.advanceTimersByTime(ms + REST_MS - 1); expect(now).not.toBeNull(); vi.advanceTimersByTime(1); expect(now).toBeNull(); });
  it('an earlier pet never ends a later one', () => { p.tap(); vi.advanceTimersByTime(1400); p.tap(); const second = now, ms = lasts(played[1]); vi.advanceTimersByTime(ms + REST_MS - 1); expect(now).toBe(second); vi.advanceTimersByTime(1); expect(now).toBeNull(); });
  it('never plays the same reaction or line twice running', () => { let word = ''; for (let i = 0; i < 300; i++) { p.tap(); expect(now!.word).not.toBe(word); word = now!.word; if (i) expect(played[i]).not.toBe(played[i - 1]); vi.advanceTimersByTime(1500); } expect(new Set(played).size).toBe(PET_ACTS.length); });
  it('quick taps make him dizzy once, not over and over', () => { for (let i = 0; i < 8; i++) { p.tap(); vi.advanceTimersByTime(120); } expect(played.filter((x) => x === 'dizzy')).toHaveLength(1); expect(played.at(-1)).toBe('dizzy'); vi.advanceTimersByTime(lasts('dizzy') + REST_MS); expect(now).toBeNull(); });
  it('press and hold lasts until let go, and is not also a tap', () => { p.down(); vi.advanceTimersByTime(HOLD_MS); expect(now!.kind).toBe('hold'); vi.advanceTimersByTime(60_000); expect(now!.kind).toBe('hold'); expect(p.up()).toBe(true); expect(stopped).toBe(1); vi.advanceTimersByTime(REST_MS); expect(now).toBeNull(); });
  it('a short press is a tap, and leaving the page clears every timer', () => { p.down(); vi.advanceTimersByTime(100); expect(p.up()).toBe(false); p.tap(); p.down(); p.dispose(); const n = now; vi.advanceTimersByTime(10_000); expect(now).toBe(n); expect(played).toHaveLength(1); });
});
describe('reactions', () => {
  it('has plenty for petting, each moving more than one part', () => { expect(PET_ACTS.length).toBeGreaterThanOrEqual(8); for (const a of PET_ACTS) expect(Object.keys(REACTIONS[a].parts).length, a).toBeGreaterThanOrEqual(2); });
  it('only moves transform and opacity', () => { for (const [k, r] of Object.entries(REACTIONS)) for (const f of Object.values(r.parts).flat()) for (const p of Object.keys(f as object)) expect(['transform', 'opacity', 'offset', 'transformOrigin'], k).toContain(p); });
  it('picks fairly from a list of one', () => { const f = noRepeat(['a']); expect([f(), f()]).toEqual(['a', 'a']); });
});
