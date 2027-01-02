import { useEffect, useState } from 'preact/hooks';
import { S, set, kgNow } from '../lib/store';
import type { Program, SItem, Session, SetKind, SetLog } from '../lib/types';
import { dateOf, dayOf, dur, fmtDay, fmtTime, load, num, toKg, uid, wt, wu } from '../lib/util';
import { Chips, ExPic, F, Icon, Num, Seg, Sheet, Stepper, Toggle, close, closeAll, confirm, open, registry, swap, toast } from '../ui/kit';
import { Buddy } from '../ui/Buddy';
import { Confetti, Count, react } from '../ui/motion';
import { exById, loadExercises, nameOf } from '../lib/exercises';
import { suggest } from '../lib/split';
import { KINDS, counts } from '../lib/sets';
import { U, activePlan, afterSet, bestOf, cardio, ended, finishWith, lastSets, logged, maxOffers, minutesOf, newItem, records, setMax, showKg, timed, toItem, volumeOf } from '../lib/training';
import { liftKcal } from '../lib/nutrition';
import { buzz } from '../lib/platform';
import { writeExercise } from '../lib/health';
import { upNext } from '../lib/schedule';
import { Plates } from './plan';
import { Route } from './walk';
import { endTimer, now, startRest, startWork, timer, whenWorkEnds } from './clock';

const clock = (sec: number) => `${Math.floor(sec / 3600) ? `${Math.floor(sec / 3600)}:` : ''}${String(Math.floor(sec / 60) % 60).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
const secs = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const isTimed = (i: SItem, q?: SetLog) => q?.kind === 'timed' || timed(q?.goal ?? i.reps);

export function begin(p: Program | null, di: number) {
  const d = p?.days[di];
  set(() => ({ live: { id: uid(), start: Date.now(), name: d?.name ?? 'Workout', programId: p?.id, dayIdx: d ? di : undefined, items: d?.items.map(toItem) ?? [] } }));
  open('live');
}
const upLive = (f: (l: Session) => Session) => set((s) => (s.live ? { live: f(s.live) } : {}));
const patch = (x: Session, k: number, f: (i: SItem) => SItem): Session => ({ ...x, items: x.items.map((i, n) => (n === k ? f(i) : i)) });
const upItem = (k: number, f: (i: SItem) => SItem) => upLive((l) => patch(l, k, f));
const openAt = { k: -1 };
/** The minute an every-minute block began, so later sets stay on the beat. */
const beat: Record<string, number> = {};

function tick(k: number, j: number, go: (k: number) => void) {
  const l = S.value.live; if (!l) return;
  const i = l.items[k], q = i.sets[j], on = !q.done;
  upItem(k, (x) => ({ ...x, sets: x.sets.map((y, n) => (n === j ? { ...y, done: on, ...(on ? {} : { feel: undefined }) } : y)) }));
  buzz(on ? 'ok' : 'light'); if (!on) return;
  const items = S.value.live!.items, at = afterSet(items, k, j), left = items.some((x) => !x.skip && x.sets.some((y) => !y.done));
  if (!left) return endTimer();
  if (q.every) { const key = l.id + k, t0 = (beat[key] ??= Date.now()); startRest(Math.max(1, Math.round(q.every - (((Date.now() - t0) / 1000) % q.every)))); } else if (at.rest > 0) startRest(at.rest); else endTimer();
  if (at.next >= 0 && at.next !== k) go(at.next);
}

/** The rows of sets for one exercise. Used during a workout and when editing an old one. */
function Sets({ i, up, onTick, last }: { i: SItem; up: (f: (i: SItem) => SItem) => void; onTick?: (j: number) => void; last?: number }) {
  const u = U(), one = (j: number, o: Partial<SetLog>) => up((y) => ({ ...y, sets: y.sets.map((q, n) => (n === j ? { ...q, ...o } : q)) })), anyTimed = i.sets.every((q) => isTimed(i, q));
  // A changed weight carries to the sets after it that were planned at the same weight.
  const weigh = (j: number, v: number) => up((y) => { const was = y.sets[j].kg, kg = toKg(v, u); return { ...y, sets: y.sets.map((q, n) => (n === j || (n > j && !q.done && Math.abs(q.kg - was) < 0.01) ? { ...q, kg } : q)) }; });
  let n = 0;
  return <><div class="st-row xs sub b ctr" style="margin-top:12px"><span>Set</span><span>{i.assist ? 'Help, ' : ''}{wu(u)}</span><span>{anyTimed ? 'Seconds' : 'Reps'}</span><span>{onTick ? '' : 'Edit'}</span></div>
    {i.sets.map((x, j) => { const kind: SetKind = x.warm ? 'warm' : x.kind ?? 'work', no = kind === 'work' ? ++n : 0, tm = isTimed(i, x); return <div key={j}><div class={`st-row ${x.done && onTick ? 'dn' : ''}`}>
      <button class="setk" aria-label={`Set ${j + 1}, ${KINDS[kind].name}${x.goal ? `, ${x.goal} ${tm ? '' : 'reps'}` : ''}. Options`} onClick={() => open('setOpts', { get: () => x, up: (o: Partial<SetLog>) => one(j, o), cut: i.sets.length > 1 ? () => up((y) => ({ ...y, sets: y.sets.filter((_, m) => m !== j) })) : undefined })}><b>{KINDS[kind].short || no}</b>{x.goal && <small>{x.goal}</small>}</button>
      <Num v={load(x.kg, u) || undefined} ph="0" label={`Set ${j + 1} weight`} set={(v) => weigh(j, v)} /><Num v={x.reps} label={`Set ${j + 1} ${tm ? 'seconds' : 'reps'}`} set={(v) => one(j, { reps: Math.round(v) })} />
      {onTick ? <button class={`ck ${x.done ? 'on' : ''}`} aria-pressed={x.done} aria-label={`Set ${j + 1} done`} onClick={() => onTick(j)}><Icon n="check" w={2.6} /></button> : <button class="ib p" aria-label={`Remove set ${j + 1}`} onClick={() => up((y) => ({ ...y, sets: y.sets.filter((_, m) => m !== j) }))}><Icon n="x" size={18} /></button>}</div>
      {last === j && x.done && !x.warm && <div class="feel" role="group" aria-label={`How set ${j + 1} felt`}>{([[1, 'Easy'], [2, 'Right'], [3, 'Hard']] as const).map(([v, t]) => <button key={v} class={x.feel === v ? 'on' : ''} aria-pressed={x.feel === v} onClick={() => one(j, { feel: x.feel === v ? undefined : v })}>{t}</button>)}</div>}</div>; })}
    <button class="link" style="margin:6px 0 -8px" onClick={() => up((y) => ({ ...y, sets: [...y.sets, { ...(y.sets[y.sets.length - 1] ?? { kg: 0, reps: 8 }), done: !onTick, feel: undefined }] }))}><Icon n="plus" size={18} />Add set</button></>;
}
registry.setOpts = ({ get, up, cut }: { get: () => SetLog; up: (o: Partial<SetLog>) => void; cut?: () => void }) => {
  const q = get(), [kind, sk] = useState<SetKind>(q.warm ? 'warm' : q.kind ?? 'work'), [feel, sf] = useState(q.feel ?? 0);
  return <Sheet title="This set" foot={<button class="btn" onClick={() => close()}>Done</button>}><h3>Kind</h3><Chips wrap v={kind} set={(k) => { sk(k); up({ kind: k, warm: k === 'warm' ? true : undefined }); }} o={(Object.keys(KINDS) as SetKind[]).map((k) => [k, KINDS[k].name])} /><p class="xs sub">Warm-ups never count towards records, hard sets or your next weight.</p>
    <h3>How it felt</h3><Seg label="How it felt" v={feel} set={(v) => { sf(v); up({ feel: (v || undefined) as SetLog['feel'] }); }} o={[[0, 'Not set'], [1, 'Easy'], [2, 'Right'], [3, 'Hard']]} />{cut && <button class="btn d" onClick={() => { close(); cut(); }}>Remove this set</button>}</Sheet>;
};

registry.live = () => {
  const l = S.value.live, u = U(), first = () => Math.max(0, S.value.live?.items.findIndex((i) => !i.skip && i.sets.some((x) => !x.done)) ?? 0), [openI, so] = useState<number>(first), [lastDone, sl] = useState<[number, number] | null>(null);
  const go = (k: number) => { openAt.k = k; so(k); }, hit = (k: number, j: number) => { sl([k, j]); tick(k, j, go); };
  useEffect(() => { loadExercises(); whenWorkEnds(({ k, j }) => { if (S.value.live?.items[k]?.sets[j] && !S.value.live.items[k].sets[j].done) hit(k, j); }); return () => whenWorkEnds(({ k, j }) => { if (S.value.live?.items[k]?.sets[j] && !S.value.live.items[k].sets[j].done) tick(k, j, () => {}); }); }, []);
  if (!l) return null;
  // Skipping leaves out what is still to do. Sets already ticked stay.
  const all = l.items.flatMap((i) => (i.skip ? i.sets.filter((q) => q.done) : i.sets)), done = all.filter((x) => x.done).length, sec = Math.max(0, Math.floor((now.value - l.start) / 1000)), r = timer.value, left = r ? Math.max(0, Math.ceil((r.end - now.value) / 1000)) : 0;
  const nk = openI >= 0 && l.items[openI] && !l.items[openI].skip && l.items[openI].sets.some((x) => !x.done) ? openI : l.items.findIndex((i) => !i.skip && i.sets.some((x) => !x.done)), ni = nk >= 0 ? l.items[nk] : undefined, nj = ni ? ni.sets.findIndex((x) => !x.done) : -1, nq = ni?.sets[nj];
  const end = () => { const x: Session = { ...l, end: Date.now(), items: l.items.filter((i) => i.sets.some((q) => q.done)).map(({ skip: _s, ...i }) => i) }, before = S.value.sessions; x.kcal = liftKcal(Math.min(240, minutesOf(x) ?? 0), kgNow.value); endTimer(); finishWith(x); set(() => ({ live: undefined })); writeExercise(x, x.name); swap('summary', { id: x.id, before }); };
  return <Sheet full back title={l.name} right={<button class="num sub b" style="min-height:44px;padding:0 8px" aria-label={`Time ${dur(sec / 60)}. Change start time`} onClick={() => open('liveStart')}>{clock(sec)}</button>} foot={<button class="btn" disabled={!done} onClick={() => (done < all.length ? confirm('Finish now?', `${all.length - done} sets are not ticked. They will be left out.`, 'Finish', end, true) : end())}>Finish, {done} of {all.length} sets done</button>}>
    <div class="bar" role="img" aria-label={`${done} of ${all.length} sets done`}><i style={{ width: (all.length ? (done / all.length) * 100 : 0) + '%', background: 'var(--accent)' }} /></div>
    {ni && nq && <div class="card tight row" style="min-height:60px"><span class="grow"><span class="xs sub">{done ? 'Next' : 'First up'}</span><br /><b>{ni.name}</b><span class="s sub num">{cardio(ni) ? `, ${ni.reps}` : `, ${KINDS[nq.warm ? 'warm' : nq.kind ?? 'work'].name.toLowerCase()} set, ${nq.kg ? `${showKg(nq.kg)} ${wu(u)} × ` : ''}${nq.goal ?? nq.reps}`}</span></span>{isTimed(ni, nq) && !cardio(ni) && !r?.work && <button class="btn t sm" onClick={() => startWork(nq.reps, { k: nk, j: nj })}><Icon n="play" size={16} />Start</button>}</div>}
    {r && <div class="rest" role="timer" aria-label={r.work ? 'Working' : 'Rest'}><i class="left" style={{ transform: `scaleX(${Math.min(1, left / r.total)})` }} /><span class="grow"><span class="xs" style="opacity:.8">{r.work ? 'Go' : 'Rest'}</span><br /><b class="num">{secs(left)}</b></span>{r.work ? <button onClick={() => hit(r.work!.k, r.work!.j)}>Done</button> : <><button aria-label="15 seconds less" onClick={() => startRest(Math.max(1, left - 15))}>−15</button><button aria-label="15 seconds more" onClick={() => startRest(left + 15)}>+15</button></>}<button onClick={endTimer}>{r.work ? 'Stop' : 'Skip'}</button></div>}
    {l.items.map((i, k) => {
      const dn = i.sets.every((x) => x.done), on = k === openI && !i.skip, last = on ? lastSets(i) : null, sg = last && !cardio(i) && !i.style ? suggest(last.sets, i.reps, u === 'us', i.assist) : null, eq = exById(i.exId)?.equipment ?? '', nextQ = i.sets.find((x) => !x.done), hard = i.sets.filter((x) => !x.warm);
      return <section class="card" key={k} style={{ ...((dn || i.skip) && !on ? { opacity: 0.62 } : {}), ...(i.ss ? { borderLeft: '4px solid var(--accent)' } : {}) }}>
        <div class="row"><button class="row grow" aria-expanded={on} disabled={i.skip} onClick={() => go(on ? -1 : k)}><ExPic exId={i.exId} media={i.media && !i.exId ? i.media : undefined} thumb name={i.name} /><span class="grow"><b>{i.name}</b><br /><span class="xs sub num">{i.skip ? (i.sets.some((x) => x.done) ? `${i.sets.filter((x) => x.done).length} sets done, rest skipped` : 'Skipped today') : `${i.section === 'warm' ? 'Warm-up, ' : ''}${i.ss ? 'Superset, ' : ''}${cardio(i) ? i.reps : `${i.sets.filter((x) => x.done).length} of ${i.sets.length} sets${i.style ? '' : `, ${i.reps}${isTimed(i) || /reps|each/.test(i.reps) ? '' : ' reps'}`}`}`}</span></span></button>{i.skip ? <button class="link" onClick={() => upItem(k, (x) => ({ ...x, skip: undefined }))}>Put back</button> : on ? <button class="ib p" aria-label={`Options for ${i.name}`} onClick={() => open('liveItem', { k })}><Icon n="dots" /></button> : dn ? <span style="color:var(--good)"><Icon n="check" /></span> : null}</div>
        {on && <>{last && <p class="s sub num" style="margin-top:10px">Last time: {last.sets.map((x) => `${x.kg ? `${showKg(x.kg)} × ` : ''}${x.reps}`).join(', ')}</p>}{sg && <p class="note s" style="margin-top:8px">{sg.why}</p>}
          {!last && !cardio(i) && i.section !== 'warm' && !hard.some((x) => x.kg) && ['barbell', 'dumbbell', 'cable', 'machine', 'kettlebells', 'EZ bar'].includes(eq) && <p class="note s" style="margin-top:8px">No weight here yet. Pick one you could lift about 3 more times than asked. The next workout builds on it.</p>}
          {cardio(i) ? <button class={`btn ${i.sets[0]?.done ? '' : 't'}`} style="margin-top:12px" onClick={() => hit(k, 0)}>{i.sets[0]?.done ? 'Done' : 'Mark as done'}</button> : <Sets i={i} up={(f) => upItem(k, f)} onTick={(j) => hit(k, j)} last={lastDone?.[0] === k ? lastDone[1] : undefined} />}
          {eq === 'barbell' && nextQ && nextQ.kg > 0 && <p style="margin-top:10px"><Plates kg={nextQ.kg} /></p>}</>}</section>; })}
    <button class="btn q" style="background:var(--card)" onClick={() => open('library', { many: (ids: string[]) => { const at = S.value.live!.items.length; upLive((x) => ({ ...x, items: [...x.items, ...ids.map((id) => toItem(newItem(id, nameOf(id))))] })); go(at); }, title: 'Add to this workout' })}><Icon n="plus" size={20} />Add exercises</button><button class="btn d" onClick={() => confirm('Discard this workout?', 'Sets you ticked will be lost.', 'Discard', () => { endTimer(); set(() => ({ live: undefined })); closeAll(); })}>Discard workout</button>{r && <div style="height:64px" />}</Sheet>;
};
registry.liveItem = ({ k }: { k: number }) => {
  const i = S.value.live?.items[k]; if (!i) return null; const len = S.value.live!.items.length;
  const mv = (n: number) => { upLive((l) => { const a = [...l.items], [x] = a.splice(k, 1); a.splice(k + n, 0, x); return { ...l, items: a }; }); close(); };
  const rest = (v: number) => upItem(k, (x) => ({ ...x, rest: v, sets: x.sets.map((q) => (q.rest != null && !q.warm && q.rest > 20 && !q.every ? { ...q, rest: v } : q)) }));
  return <Sheet title={i.name}><F label="Rest between sets"><Stepper label="Rest" unit="sec" step={15} max={600} v={i.rest} set={rest} /></F>{i.exId && <button class="btn q" onClick={() => swap('ex', { id: i.exId })}>How to do it</button>}
    <div class="two"><button class="btn q" onClick={() => swap('library', { muscle: exById(i.exId)?.primary[0], pick: (id: string) => upItem(k, (x) => ({ ...toItem({ ...newItem(id, nameOf(id)), plan: undefined, sets: x.sets.filter((q) => !q.warm).length || 1, reps: x.reps, rest: x.rest, section: x.section as any }), ss: x.ss })) })}><Icon n="swap" size={20} />Swap</button><button class="btn q" onClick={() => { upItem(k, (x) => ({ ...x, skip: true })); close(); toast('Skipped today. Your plan stays the same.', () => upItem(k, (x) => ({ ...x, skip: undefined }))); }}>Skip today</button></div>
    <div class="two"><button class="btn q" disabled={k === 0} onClick={() => mv(-1)}>Move up</button><button class="btn q" disabled={k === len - 1} onClick={() => mv(1)}>Move down</button></div>
    <button class="btn d" onClick={() => { const old = S.value.live; upLive((l) => ({ ...l, items: l.items.filter((_, j) => j !== k) })); close(); toast('Removed from this workout', () => set(() => ({ live: old }))); }}>Remove from this workout</button></Sheet>;
};
registry.liveStart = () => { const l = S.value.live; if (!l) return null; return <Sheet title="When did you start?"><p class="sub">The clock runs by itself. Change it if you began earlier.</p><When start={l.start} set={(start) => upLive((x) => ({ ...x, start: Math.min(start, Date.now()) }))} /><button class="btn" onClick={() => close()}>Done</button></Sheet>; };

/** A date and a time of day. */
const hm = (t: number) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const at = (day: string, time: string) => { const d = dateOf(day), [h, m] = time.split(':').map(Number); d.setHours(h || 0, m || 0, 0, 0); return +d; };
export const When = ({ start, set: s }: { start: number; set: (t: number) => void }) => <div class="two"><F label="Date"><div class="in"><input type="date" max={dayOf()} value={dayOf(start)} onInput={(e) => e.currentTarget.value && s(at(e.currentTarget.value, hm(start)))} /></div></F><F label="Started"><div class="in"><input type="time" value={hm(start)} onInput={(e) => e.currentTarget.value && s(at(dayOf(start), e.currentTarget.value))} /></div></F></div>;

/* ---------- afterwards ---------- */
const upSession = (id: string, f: (x: Session) => Session) => set((s) => ({ sessions: s.sessions.map((x) => (x.id === id ? f(x) : x)) }));
const Times = ({ x }: { x: Session }) => <><When start={x.start} set={(start) => upSession(x.id, (y) => ({ ...y, start, end: start + (y.end! - y.start) }))} /><F label="How long it took"><Stepper label="Minutes" unit="min" step={5} max={600} ph="Not logged" v={minutesOf(x) != null ? Math.round(minutesOf(x)!) : undefined} set={(m) => upSession(x.id, (y) => ({ ...y, end: y.start + m * 6e4, untimed: m ? undefined : true, kcal: m ? liftKcal(Math.min(240, m), kgNow.value) : undefined }))} /></F></>;
registry.times = ({ id }: { id: string }) => { const x = S.value.sessions.find((s) => s.id === id); return x ? <Sheet title="Date and time" foot={<button class="btn" onClick={() => close()}>Done</button>}><Times x={x} /></Sheet> : null; };
registry.summary = ({ id, before }: { id: string; before: Session[] }) => {
  useEffect(() => { const a = [350, 1500].map((t, i) => setTimeout(() => react(i ? 'flex' : 'hop'), t)); return () => a.forEach(clearTimeout); }, []);
  const x = S.value.sessions.find((s) => s.id === id), u = U(); if (!x) return null; const pr = records(x, before), offers = maxOffers(x), mins = minutesOf(x);
  return <Sheet title="Nice work" foot={<button class="btn" onClick={closeAll}>Done</button>}><div style="display:grid;place-items:center;position:relative"><Confetti /><Buddy b={S.value.buddy} mood="strong" size={140} /></div>
    <div class="tri ctr"><button class="ctr" style="min-height:52px" aria-label={`${mins != null ? dur(mins) : 'No time logged'}. Change`} onClick={() => open('times', { id })}><p class="b num" style="font-size:22px">{mins != null ? <Count v={mins} f={dur} /> : 'Add'}</p><p class="xs sub">Time, tap to edit</p></button><div><p class="b num" style="font-size:22px"><Count v={x.items.reduce((a, i) => a + i.sets.filter((q) => q.done && !q.warm).length, 0)} /></p><p class="xs sub">Hard sets</p></div><div><p class="b num" style="font-size:22px"><Count v={volumeOf(x)} f={(n) => wt(n, u, 0)} /></p><p class="xs sub">{wu(u)} lifted</p></div></div>
    {pr.length > 0 && <div class="note"><b>New best</b>{pr.map((i) => <p key={i.name} class="num">{i.name}, estimated one-rep max {wt(bestOf(i), u, 0)} {wu(u)}</p>)}</div>}
    {offers.map((o) => <div class="card row" style="background:var(--card2);box-shadow:none;padding:12px 14px" key={o.i.name}><span class="grow s num"><b>{o.i.name}</b><br />Your sets suggest a max near {showKg(o.to)} {wu(u)}. It is set to {showKg(o.from)}.</span><button class="btn t sm" onClick={() => { const old = S.value.maxes; setMax(o.i, o.to, 'logged'); toast('Max updated', () => set(() => ({ maxes: old }))); }}>Update</button></div>)}
    {(x.kcal ?? 0) >= 5 && <p class="s sub ctr num">Roughly {num(x.kcal ?? 0)} calories. That figure is a guess, so it is {S.value.goals.addExercise ? 'worth treating lightly' : 'not added to your food budget'}.</p>}</Sheet>;
};
/** Say a workout happened: the planned one, another day of the plan, or anything else. */
registry.didIt = ({ di: d0, day }: { di?: number; day?: string }) => {
  const p = activePlan(), [di, sd] = useState<number>(d0 ?? (p ? upNext() % p.days.length : -1)), [name, sn] = useState(''), [start, ss] = useState(() => (day && day !== dayOf() ? at(day, '18:00') : Date.now())), [min, sm] = useState<number | undefined>(undefined), [full, sf] = useState(false);
  const save = () => { const x = logged({ plan: p, di: di >= 0 ? di : undefined, name: name.trim() || 'Workout', start: min && start + min * 6e4 > Date.now() ? Date.now() - min * 6e4 : start, minutes: min, asPlanned: full }); if (min) x.kcal = liftKcal(Math.min(240, min), kgNow.value); const before = S.value; finishWith(x); if (min) writeExercise(x, x.name); closeAll(); react('flex'); toast(`${x.name} is logged`, () => set(() => ({ sessions: before.sessions, programs: before.programs }))); };
  return <Sheet title="Log a workout" foot={<button class="btn" onClick={save}>Save workout</button>}>{p && <><h3>Which one?</h3><Chips wrap v={di} set={sd} o={[...p.days.map((x, i): [number, string] => [i, x.name]), [-1, 'Something else']]} /></>}{di < 0 && <div class="in"><input aria-label="Name" placeholder="Swimming, climbing, yoga" value={name} onInput={(e) => sn(e.currentTarget.value)} /></div>}
    <When start={start} set={(t) => ss(Math.min(t, Date.now()))} /><F label="How long? Optional"><Stepper label="Minutes" unit="min" step={5} max={600} ph="Skip" v={min} set={(v) => sm(v || undefined)} /></F>{di >= 0 && <Toggle label="Fill in the sets as planned" on={full} set={sf} />}{di >= 0 && !full && <p class="xs sub">Without the sets, it counts as done but not towards volume or records. You can add sets later from History.</p>}</Sheet>;
};
registry.history = () => {
  const h = ended(), w = [...S.value.walks].sort((a, b) => b.start - a.start), u = U(), [t, st] = useState<'w' | 'k'>('w'), [n, sn] = useState(60);
  return <Sheet full title="History"><Seg label="Show" v={t} set={st} o={[['w', 'Workouts'], ['k', 'Walks and runs']]} /><button class="btn t" onClick={() => open(t === 'w' ? 'didIt' : 'walk')}><Icon n="plus" size={20} />{t === 'w' ? 'Log a past workout' : 'Add a walk or run'}</button>
    {t === 'w' ? (h.length ? <><div class="card tight">{h.slice(0, n).map((x) => { const m = minutesOf(x), v = volumeOf(x); return <button class="li" key={x.id} onClick={() => open('session', { id: x.id })}><span class="t"><b>{x.name}</b><span class="xs sub num">{[fmtDay(dayOf(x.start)), m != null ? dur(m) : '', v > 0 ? `${wt(v, u, 0)} ${wu(u)}` : ''].filter(Boolean).join(', ')}</span></span><Icon n="next" size={18} /></button>; })}</div>{h.length > n && <button class="btn q" style="background:var(--card)" onClick={() => sn(n + 100)}>Show older</button>}</> : <p class="card sub">Finished workouts show up here.</p>) : w.length ? <div class="card tight">{w.map((x) => <div class="li" key={x.id}><Route path={x.path} size={52} /><div class="t"><b class="num">{(x.m / (u === 'us' ? 1609.344 : 1000)).toFixed(2)} {u === 'us' ? 'mi' : 'km'}</b><span class="xs sub num">{fmtDay(dayOf(x.start))}, {dur((x.end - x.start) / 6e4)}, {num(x.kcal)} cal</span></div><button class="ib p" aria-label="Delete" onClick={() => { const old = S.value.walks; set((s) => ({ walks: s.walks.filter((y) => y.id !== x.id) })); toast('Deleted', () => set(() => ({ walks: old }))); }}><Icon n="trash" size={19} /></button></div>)}</div> : <p class="card sub">Measured walks show up here.</p>}</Sheet>;
};
registry.session = ({ id }: { id: string }) => {
  const x = S.value.sessions.find((s) => s.id === id), u = U(), [edit, se] = useState(false); useEffect(() => { loadExercises(); }, []); if (!x) return null; const m = minutesOf(x), v = volumeOf(x);
  return <Sheet full title={x.name} right={<button class="link" onClick={() => se(!edit)}>{edit ? 'Done' : 'Edit'}</button>}>{edit ? <div class="card col"><F label="Name"><div class="in"><input value={x.name} onInput={(e) => { const name = e.currentTarget.value; upSession(id, (y) => ({ ...y, name })); }} /></div></F><Times x={x} /></div> : <p class="sub num" style="padding:0 4px">{fmtDay(dayOf(x.start))}, {fmtTime(x.start)}. {m != null ? dur(m) : 'No time logged'}{v > 0 ? `. ${wt(v, u, 0)} ${wu(u)} lifted` : ''}</p>}
    {x.items.map((i, k) => <section class="card" key={k}><div class="row"><ExPic exId={i.exId} thumb name={i.name} /><b class="grow">{i.name}</b>{edit && <button class="ib p" aria-label={`Remove ${i.name}`} onClick={() => { upSession(id, (y) => ({ ...y, items: y.items.filter((_, n) => n !== k) })); toast('Removed', () => upSession(id, () => x)); }}><Icon n="trash" size={18} /></button>}</div>
      {edit && !cardio(i) ? <Sets i={i} up={(f) => upSession(id, (y) => patch(y, k, f))} /> : <p class="s sub num" style="margin-top:8px">{cardio(i) ? i.reps : i.sets.filter((q) => q.done).map((q) => `${q.kg ? `${showKg(q.kg)} × ` : ''}${q.reps}${q.warm ? ' (warm-up)' : counts(q) ? '' : ` (${KINDS[q.kind!].name.toLowerCase()})`}${q.feel ? `, ${['', 'easy', 'right', 'hard'][q.feel]}` : ''}`).join(' · ')}</p>}</section>)}
    {!x.items.length && !edit && <p class="card sub">No sets were logged. Tap Edit to add what you did.</p>}
    {edit && <button class="btn q" style="background:var(--card)" onClick={() => open('library', { many: (ids: string[]) => upSession(id, (y) => ({ ...y, items: [...y.items, ...ids.map((e) => { const t = toItem(newItem(e, nameOf(e))); return { ...t, sets: t.sets.map((q) => ({ ...q, done: true })) }; })] })), title: 'Add what you did' })}><Icon n="plus" size={20} />Add exercises</button>}
    <div class="card"><F label="Note"><div class="in"><textarea value={x.note ?? ''} onInput={(e) => { const note = e.currentTarget.value; upSession(id, (y) => ({ ...y, note })); }} /></div></F></div><button class="btn d" onClick={() => { const old = S.value.sessions; set((s) => ({ sessions: s.sessions.filter((y) => y.id !== id) })); close(); toast('Workout deleted', () => set(() => ({ sessions: old }))); }}>Delete workout</button></Sheet>;
};
