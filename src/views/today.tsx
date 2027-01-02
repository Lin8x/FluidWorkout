import { S, set, day, today, entries, total, targetsOn, budget, exerciseKcal, stepsOn, carbs, streak, kgNow } from '../lib/store';
import { addDays, fmtDay, num, dur, wt, wu, fmtTime, daysBetween, dayOf } from '../lib/util';
import { PetBuddy, usePet } from '../ui/Pet';
import { Count, react } from '../ui/motion';
import { ExPic, Icon, Ring, Meter, Sheet, close, open, registry, toast } from '../ui/kit';
import { DayStrip } from '../ui/Calendar';
import { buddyLine, tips } from '../lib/insight';
import { nightOn, asleep, writeWater } from '../lib/health';
import { trend } from '../lib/nutrition';
import { buzz } from '../lib/platform';
import { tab } from './nav';
import { begin } from './live';
import { HabitCard, TrackCard } from './track';
import { isOn, shown } from '../lib/trackers';
import { ended, minutesOf, volumeOf } from '../lib/training';
import { dueOn, moveTo, plannedOn, skipIt, type Planned } from '../lib/schedule';
import type { Nutri, Targets } from '../lib/types';

export interface Dash { label: string; v: number; goal: number; unit: string; color: string; limit?: boolean }
/** Which three nutrients the dashboard shows. */
export const dash = (t: Nutri, g: Targets): Dash[] => { const k = S.value.goals, cl = k.netCarbs ? 'Net carbs' : 'Carbs';
  return k.dash === 'heart' ? [{ label: 'Saturated fat', v: t.sat ?? 0, goal: Math.round((g.kcal * 0.1) / 9), unit: 'g', color: 'var(--f)', limit: true }, { label: 'Sodium', v: t.na ?? 0, goal: 2300, unit: 'mg', color: 'var(--c)', limit: true }, { label: 'Fiber', v: t.fib ?? 0, goal: Math.round(g.kcal * 0.014), unit: 'g', color: 'var(--fib)' }]
    : k.dash === 'carb' ? [{ label: cl, v: carbs(t), goal: g.c, unit: 'g', color: 'var(--c)', limit: true }, { label: 'Sugar', v: t.sug ?? 0, goal: Math.round((g.kcal * 0.2) / 4), unit: 'g', color: 'var(--p)', limit: true }, { label: 'Fiber', v: t.fib ?? 0, goal: Math.round(g.kcal * 0.014), unit: 'g', color: 'var(--fib)' }]
      : [{ label: 'Protein', v: t.p, goal: g.p, unit: 'g', color: 'var(--p)' }, { label: cl, v: carbs(t), goal: g.c, unit: 'g', color: 'var(--c)' }, { label: 'Fat', v: t.f, goal: g.f, unit: 'g', color: 'var(--f)' }]; };
export const DashCards = ({ t, g }: { t: Nutri; g: Targets }) => <div class="tri">{dash(t, g).map((x) => { const left = x.goal - x.v; return <div class="card col" style="gap:8px" key={x.label}><span class="row gap6 xs b"><i style={{ width: '9px', height: '9px', borderRadius: '5px', background: x.color, flex: 'none' }} />{x.label}</span><span class="v num"><Count v={x.v} id={x.label} /><small class="xs sub" style="font-weight:600;letter-spacing:0"> / {num(x.goal)}{x.unit}</small></span><Meter v={x.v / (x.goal || 1)} color={x.color} /><span class="xs sub">{left >= 0 ? `${num(left)} ${x.unit} left` : `${num(-left)} ${x.unit} over${x.limit ? '' : ' goal'}`}</span></div>; })}</div>;

/** Today's workout. It stays here until it is done, moved or let go. */
function WorkoutCard({ d }: { d: string }) {
  const s = S.value, plan = dueOn(d), other = ended().find((x) => dayOf(x.start) === d), u = plan.state !== 'due' && plan.state !== 'missed' && plan.state !== 'done' && other ? { state: 'done' as const, x: other } : plan;
  if (d < today.value && u.state === 'rest') return null;
  if (s.live && d === today.value) return <button class="card row wo" onClick={() => open('live')}><Icon n="play" /><span class="grow"><b>{s.live.name}</b><br /><span class="s" style="opacity:.8">In progress. Tap to go back</span></span><Icon n="next" size={18} /></button>;
  if (u.state === 'none') return d !== today.value ? null : <section class="card row"><span class="dot"><Icon n="lift" /></span><span class="grow"><b>No workout plan yet</b><br /><span class="s sub">Make one that fits you</span></span><button class="btn sm" onClick={() => open('split')}>Make a plan</button></section>;
  if (u.state === 'done') { const m = minutesOf(u.x), v = volumeOf(u.x), n = u.x.items.reduce((a, i) => a + i.sets.filter((q) => q.done && !q.warm).length, 0); return <button class="card row" onClick={() => open('session', { id: u.x.id })}><span class="ck on" aria-hidden="true"><Icon n="check" w={2.6} /></span><span class="grow"><b>{u.x.name} is done</b><br /><span class="s sub num">{[m != null ? dur(m) : '', n ? `${n} hard sets` : '', v > 0 ? `${wt(v, s.profile.units, 0)} ${wu(s.profile.units)} lifted` : ''].filter(Boolean).join(', ') || 'Tap to add time or sets'}</span></span><Icon n="next" size={18} /></button>; }
  if (u.state === 'week') return <div class="card row"><span class="ck on" aria-hidden="true"><Icon n="check" w={2.6} /></span><span class="grow"><b>Your week is complete</b><br /><span class="s sub">Every day of {u.p.name} is done. Rest, or train again if you like.</span></span><button class="btn q sm" onClick={() => (tab.value = 'train')}>Open</button></div>;
  if (u.state === 'rest') return <button class="card row" onClick={() => (tab.value = 'train')}><span class="dot"><Icon n="moon" /></span><span class="grow"><b>Rest day</b><br /><span class="s sub">{u.next ? `Next: ${u.next.d.name}, ${u.next.on === addDays(today.value, 1) ? 'tomorrow' : fmtDay(u.next.on, { weekday: 'long' })}` : 'Nothing planned'}</span></span><Icon n="next" size={18} /></button>;
  const late = u.state === 'missed', items = u.d.items.filter((i) => i.section !== 'warm'), ahead = d > today.value;
  return <section class="card col wkc" aria-label={late ? 'Workout still open' : 'Workout for today'}><div class="row btw"><span class="s b sub">{late ? `Still open from ${fmtDay(u.day, { weekday: 'long' })}` : ahead ? `Planned for ${fmtDay(d, { weekday: 'long' })}` : u.day < d ? `Moved from ${fmtDay(u.day, { weekday: 'long' })}` : 'Your workout today'}</span><button class="link s" style="margin:-8px 0" onClick={() => open('program', { id: u.p.id, day: u.di })}>Edit</button></div><h2 style="margin-top:-8px">{u.d.name}</h2>
    <div class="pics" aria-hidden="true">{items.slice(0, 4).map((i, k) => <ExPic key={k} exId={i.exId} media={i.exId ? undefined : i.media} thumb name={i.name} />)}{items.length > 4 && <span class="more num">+{items.length - 4}</span>}</div><p class="s sub" style="margin-top:-4px">{items.slice(0, 3).map((i) => i.name).join(', ')}{items.length > 3 ? ` and ${items.length - 3} more` : ''}</p>
    {!ahead && <><button class="btn" onClick={() => begin(u.p, u.di)}><Icon n="play" size={19} />Start</button><div class="two"><button class="btn q" onClick={() => open('didIt', { di: u.di, day: u.day })}>I did it</button><button class="btn q" onClick={() => open('notToday', { x: u })}>{late ? 'Let it go' : 'Not today'}</button></div></>}</section>;
}
registry.notToday = ({ x }: { x: Planned & { state: string } }) => {
  const t = today.value, flex = !x.p.days.some((d) => d.wd?.length), undo = (say: string, go: () => void) => { const was = S.value; go(); close(); toast(say, () => set(() => ({ moved: was.moved, programs: was.programs }))); };
  return <Sheet title={x.d.name}><p class="sub">No problem. What should happen with it?</p>{flex ? <button class="btn" onClick={() => undo('It is back tomorrow', () => moveTo(x, addDays(t, 1)))}>Tomorrow</button> : <div class="card tight" style="box-shadow:none;background:var(--card2)">{[1, 2, 3].map((n) => { const to = addDays(t, n), busy = plannedOn(x.p, to)[0]; return <button class="li" key={n} onClick={() => undo(`Moved to ${fmtDay(to, { weekday: 'long' })}`, () => moveTo(x, to))}><span class="t"><b>{n === 1 ? 'Tomorrow' : fmtDay(to, { weekday: 'long' })}</b>{busy && <span class="xs sub">{busy.d.name} is also that day</span>}</span><Icon n="next" size={18} /></button>; })}<button class="li" onClick={() => open('calendar', { title: 'Move to', at: t, max: addDays(t, 30), pick: (to: string) => to >= t && undo(`Moved to ${fmtDay(to)}`, () => moveTo(x, to)) })}><span class="t"><b>Another day</b></span><Icon n="next" size={18} /></button></div>}
    <button class="btn q" onClick={() => undo(flex ? 'Skipped. The next day of your plan is up.' : 'Skipped this time', () => skipIt(x))}>Skip it this time</button></Sheet>;
};

export function Today() {
  const pet = usePet(), s = S.value, d = day.value, u = s.profile.units, line = buddyLine(d), t = total(entries(d)), list = shown.value, isToday = d === today.value;
  const drink = (ml: number) => { if (ml > 0) react('sip'); set((x) => ({ water: { ...x.water, [d]: Math.max(0, (x.water[d] ?? 0) + ml) } })); buzz(); if (ml > 0) writeWater(ml).catch(() => {}); };
  const goTip: Record<string, () => void> = { add: () => open('add'), sleep: () => open('sleep'), train: () => (tab.value = 'train'), analysis: () => open('analysis'), goals: () => open('goals'), walk: () => open('walk') };
  const say = <p class="say" key={pet.now?.word ?? line.text}><span>{pet.now?.word ?? line.text}</span></p>;
  const card: Record<string, () => preact.ComponentChildren> = {
    train: () => <WorkoutCard d={d} />,
    cal: () => { const b = budget(d), left = b - t.kcal, ex = exerciseKcal(d); return <section class="card hero" aria-label="Calories"><div class="row btw"><div><p class="big num"><Count v={Math.abs(left)} id="left" /></p><p class="b" style="margin-top:6px">{left >= 0 ? 'calories left' : 'calories over'}</p><p class="s sub num" style="margin-top:2px"><Count v={t.kcal} id="eaten" /> eaten of {num(b)}</p></div><Ring v={t.kcal / b} size={142} w={11} color="var(--accent)" over={left < -b * 0.05}><PetBuddy pet={pet} mood={line.mood} size={102} /></Ring></div>{say}{ex > 0 && <button class="link s" style="margin-bottom:-10px" onClick={() => open('goals')}><Icon n="flame" size={17} />{num(ex)} burned moving, {s.goals.addExercise ? 'added to your budget' : 'not added to your budget'}</button>}</section>; },
    macros: () => <DashCards t={t} g={targetsOn(d)} />,
    steps: () => { const n = stepsOn(d); return <button class="tile" onClick={() => open('walk')}><span class="row gap6 s b"><Icon n="walk" size={19} />Steps</span><span class="v num"><Count v={n} id="steps" /></span><Meter v={n / s.goals.steps} color="var(--accent)" /><span class="xs sub">Goal {num(s.goals.steps)}. Measure a walk</span></button>; },
    water: () => { const w = s.water[d] ?? 0; return <div class="tile"><span class="row gap6 s b"><Icon n="drop" size={19} />Water</span><span class="v num"><Count v={w} id="water" f={(n) => (u === 'us' ? num(n / 29.57) : num(n / 1000, 2))} /> <small>{u === 'us' ? `/ ${num(s.goals.waterMl / 29.57)} oz` : `/ ${num(s.goals.waterMl / 1000, 1)} L`}</small></span><Meter v={w / s.goals.waterMl} color="var(--f)" /><span class="row gap6" style="margin:-2px 0 -6px"><button class="chip" style="background:var(--card2);flex:1;justify-content:center" aria-label="Remove a glass" disabled={!w} onClick={() => drink(-237)}>−</button><button class="chip" style="background:var(--card2);flex:1;justify-content:center" aria-label="Add a glass" onClick={() => drink(237)}>+</button></span></div>; },
    sleep: () => { const n = nightOn(d); return <button class="tile" onClick={() => open('sleep')}><span class="row gap6 s b"><Icon n="moon" size={19} />Sleep</span><span class="v num">{n ? dur(asleep(n)) : 'Add'}</span><span class="xs sub">{n ? `${fmtTime(n.start)} to ${fmtTime(n.end)}` : 'Log last night or connect a sleep app'}</span></button>; },
    fast: () => { const f = s.fasts[s.fasts.length - 1], on = f && !f.end, h = on ? (Date.now() - f.start) / 36e5 : 0; return <button class="tile" onClick={() => open('fast')}><span class="row gap6 s b"><Icon n="clock" size={19} />Fasting</span><span class="v num">{on ? dur(h * 60) : 'Off'}</span>{on && <Meter v={h / f.h} color="var(--fib)" />}<span class="xs sub">{on ? (h >= f.h ? `${f.h} hour goal reached` : `${dur((f.h - h) * 60)} to go`) : 'Start a timer if it suits you'}</span></button>; },
    weight: () => { const tr = trend(s.weights), last = tr[tr.length - 1], wk = last && tr.filter((x) => daysBetween(x.day, last.day) >= 6).pop(); return <button class="tile" onClick={() => open('weight')}><span class="row gap6 s b"><Icon n="scale" size={19} />Weight</span><span class="v num">{wt(last?.kg ?? kgNow.value, u)} <small>{wu(u)}</small></span><span class="xs sub">{last && wk ? `${last.kg - wk.kg > 0 ? 'Up' : 'Down'} ${wt(Math.abs(last.kg - wk.kg), u)} ${wu(u)} over a week` : 'Log your weight'}</span></button>; },
    habits: () => <HabitCard d={d} />,
    tips: () => { const l = tips(d); return l.length ? <section><div class="sec"><h2>Suggestions</h2></div><div class="card tight">{l.map((x) => <button class="li" key={x.id} onClick={() => goTip[x.go ?? '']?.()}><span class="t"><b>{x.title}</b><span class="s sub">{x.body}</span></span><Icon n="next" size={18} /></button>)}</div></section> : null; },
    digest: () => <button class="card row" onClick={() => open('digest')}><span class="dot"><Icon n="chart" /></span><span class="grow"><b>Weekly digest</b><br /><span class="s sub">Your week in a few sentences</span></span><Icon n="next" size={18} /></button>,
  };
  // Small tiles sit two to a row. Wide cards break the row.
  const rows: { wide: boolean; ids: string[] }[] = []; for (const f of list) { const l = rows[rows.length - 1]; if (f.wide || !l || l.wide) rows.push({ wide: !!f.wide, ids: [f.id] }); else l.ids.push(f.id); }
  const show = (id: string) => <div class="cell" key={id}>{card[id] ? card[id]() : <TrackCard id={id} d={d} />}</div>;
  return <div class="page">
    <div class="row btw"><h1>{isToday ? 'Today' : fmtDay(d, { weekday: 'long' })}</h1><div class="row gap6">{streak.value > 1 && isOn('cal') && <span class="chip num" aria-label={`${streak.value} day logging streak`}><Icon n="flame" size={18} />{streak.value}</span>}<button class="ib" aria-label="Settings" onClick={() => open('settings')}><Icon n="gear" size={22} /></button></div></div>
    <DayStrip />
    {!isOn('cal') && <section class="card row" aria-label={s.buddy.name}><PetBuddy pet={pet} mood={line.mood} size={84} /><div class="grow">{say}</div></section>}
    {rows.map((r) => (r.wide ? show(r.ids[0]) : <div class="two cells" key={r.ids[0]}>{r.ids.map(show)}</div>))}
    <button class="btn q" style="background:var(--card)" onClick={() => open('choose')}><Icon n="edit" size={19} />Customize Today</button>
  </div>;
}
