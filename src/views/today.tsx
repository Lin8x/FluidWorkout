import { S, set, day, today, entries, total, targetsOn, budget, exerciseKcal, stepsOn, carbs, streak, byDay, kgNow } from '../lib/store';
import { addDays, fmtDay, num, dur, weekOf, wt, wu, fmtTime, daysBetween, dateOf } from '../lib/util';
import { useState } from 'preact/hooks';
import { Buddy } from '../ui/Buddy';
import { Count, Hearts, react } from '../ui/motion';
import { Icon, Ring, Meter, open, toast } from '../ui/kit';
import { buddyLine, tips } from '../lib/insight';
import { nightOn, asleep, writeWater } from '../lib/health';
import { trend } from '../lib/nutrition';
import { buzz } from '../lib/platform';
import { tab } from './nav';
import type { Nutri, Targets } from '../lib/types';

export function DayStrip() {
  const d = day.value, w = weekOf(d);
  return <div><div class="row btw" style="margin:-4px 0 6px"><button class="ib p" aria-label="Previous week" onClick={() => (day.value = addDays(d, -7))}><Icon n="back" size={20} /></button><button class="link" style="color:var(--ink)" onClick={() => (day.value = today.value)}>{d === today.value ? 'Today' : fmtDay(d)}</button><button class="ib p" aria-label="Next week" disabled={addDays(w[0], 7) > addDays(today.value, 7)} onClick={() => (day.value = addDays(d, 7))}><Icon n="next" size={20} /></button></div>
    <div class="wk">{w.map((x) => <button key={x} class={`${x === d ? 'on' : ''} ${byDay.value.has(x) ? 'lg' : ''}`} aria-pressed={x === d} aria-label={`${fmtDay(x)}${byDay.value.has(x) ? ', food logged' : ''}`} onClick={() => (day.value = x)}>{fmtDay(x, { weekday: 'short' }).slice(0, 2)}<span class="num">{dateOf(x).getDate()}</span></button>)}</div></div>;
}
export interface Dash { label: string; v: number; goal: number; unit: string; color: string; limit?: boolean }
/** Which three nutrients the dashboard shows. */
export const dash = (t: Nutri, g: Targets): Dash[] => { const k = S.value.goals, cl = k.netCarbs ? 'Net carbs' : 'Carbs';
  return k.dash === 'heart' ? [{ label: 'Saturated fat', v: t.sat ?? 0, goal: Math.round((g.kcal * 0.1) / 9), unit: 'g', color: 'var(--f)', limit: true }, { label: 'Sodium', v: t.na ?? 0, goal: 2300, unit: 'mg', color: 'var(--c)', limit: true }, { label: 'Fiber', v: t.fib ?? 0, goal: Math.round(g.kcal * 0.014), unit: 'g', color: 'var(--fib)' }]
    : k.dash === 'carb' ? [{ label: cl, v: carbs(t), goal: g.c, unit: 'g', color: 'var(--c)', limit: true }, { label: 'Sugar', v: t.sug ?? 0, goal: Math.round((g.kcal * 0.2) / 4), unit: 'g', color: 'var(--p)', limit: true }, { label: 'Fiber', v: t.fib ?? 0, goal: Math.round(g.kcal * 0.014), unit: 'g', color: 'var(--fib)' }]
      : [{ label: 'Protein', v: t.p, goal: g.p, unit: 'g', color: 'var(--p)' }, { label: cl, v: carbs(t), goal: g.c, unit: 'g', color: 'var(--c)' }, { label: 'Fat', v: t.f, goal: g.f, unit: 'g', color: 'var(--f)' }]; };
export const DashCards = ({ t, g }: { t: Nutri; g: Targets }) => <div class="tri">{dash(t, g).map((x) => { const left = x.goal - x.v; return <div class="card col" style="gap:8px" key={x.label}><span class="row gap6 xs b"><i style={{ width: '9px', height: '9px', borderRadius: '5px', background: x.color, flex: 'none' }} />{x.label}</span><span class="v num"><Count v={x.v} id={x.label} /><small class="xs sub" style="font-weight:600;letter-spacing:0"> / {num(x.goal)}{x.unit}</small></span><Meter v={x.v / (x.goal || 1)} color={x.color} /><span class="xs sub">{left >= 0 ? `${num(left)} ${x.unit} left` : `${num(-left)} ${x.unit} over${x.limit ? '' : ' goal'}`}</span></div>; })}</div>;

const PETS = ['That is the spot.', 'Hi there.', 'Again, please.', 'Best part of my day.', 'Okay, back to work.'];
export function Today() {
  const [pets, sp] = useState(0), [word, sw] = useState('');
  const s = S.value, d = day.value, t = total(entries(d)), b = budget(d), left = b - t.kcal, line = buddyLine(d), ex = exerciseKcal(d), n = nightOn(d), steps = stepsOn(d), water = s.water[d] ?? 0, u = s.profile.units;
  const tr = trend(s.weights), last = tr[tr.length - 1], wk = last && tr.filter((x) => daysBetween(x.day, last.day) >= 6).pop(), fast = s.fasts[s.fasts.length - 1], on = fast && !fast.end, fh = on ? (Date.now() - fast.start) / 36e5 : 0, tp = tips(d), done = s.sessions.filter((x) => x.end), lastS = done.sort((a, z) => z.start - a.start)[0];
  const prog = s.programs.find((p) => p.id === s.active), nx = prog?.days[prog.next % prog.days.length];
  const drink = (ml: number) => { if (ml > 0) react('sip'); set((x) => ({ water: { ...x.water, [d]: Math.max(0, (x.water[d] ?? 0) + ml) } })); buzz(); if (ml > 0) writeWater(ml).catch(() => {}); };
  const goTip: Record<string, () => void> = { add: () => open('add'), sleep: () => open('sleep'), train: () => (tab.value = 'train'), analysis: () => open('analysis'), goals: () => open('goals'), walk: () => open('walk') };
  return <div class="page">
    <div class="row btw"><h1>{d === today.value ? 'Today' : fmtDay(d, { weekday: 'long' })}</h1><div class="row gap6">{streak.value > 1 && <span class="chip num" aria-label={`${streak.value} day logging streak`}><Icon n="flame" size={18} />{streak.value}</span>}<button class="ib" aria-label="Settings" onClick={() => open('settings')}><Icon n="gear" size={22} /></button></div></div>
    <DayStrip />
    <section class="card hero" aria-label="Calories">
      <div class="row btw"><div><p class="big num"><Count v={Math.abs(left)} id="left" /></p><p class="b" style="margin-top:6px">{left >= 0 ? 'calories left' : 'calories over'}</p><p class="s sub num" style="margin-top:2px"><Count v={t.kcal} id="eaten" /> eaten of {num(b)}</p></div>
        <Ring v={t.kcal / b} size={142} w={11} color="var(--accent)" over={left < -b * 0.05}><button class="pet" aria-label={`Pet ${s.buddy.name || 'your buddy'}`} onClick={() => { sp(pets + 1); sw(PETS[pets % PETS.length]); react(pets % 3 === 2 ? 'hop' : 'pet'); buzz(); setTimeout(() => sw(''), 2600); }}><Hearts n={pets} /><Buddy b={s.buddy} mood={word ? 'proud' : line.mood} size={102} /></button></Ring></div>
      <p class="say" key={word || line.text}><span>{word || line.text}</span></p>
      {ex > 0 && <button class="link s" style="margin-bottom:-10px" onClick={() => open('goals')}><Icon n="flame" size={17} />{num(ex)} burned moving, {s.goals.addExercise ? 'added to your budget' : 'not added to your budget'}</button>}
    </section>
    <DashCards t={t} g={targetsOn(d)} />
    <div class="two">
      <button class="tile" onClick={() => open('walk')}><span class="row gap6 s b"><Icon n="walk" size={19} />Steps</span><span class="v num"><Count v={steps} id="steps" /></span><Meter v={steps / s.goals.steps} color="var(--accent)" /><span class="xs sub">Goal {num(s.goals.steps)}. Measure a walk</span></button>
      <div class="tile"><span class="row gap6 s b"><Icon n="drop" size={19} />Water</span><span class="v num"><Count v={water} id="water" f={(w) => (u === 'us' ? num(w / 29.57) : num(w / 1000, 2))} /> <small>{u === 'us' ? `/ ${num(s.goals.waterMl / 29.57)} oz` : `/ ${num(s.goals.waterMl / 1000, 1)} L`}</small></span><Meter v={water / s.goals.waterMl} color="var(--f)" /><span class="row gap6" style="margin:-2px 0 -6px"><button class="chip" style="background:var(--card2);flex:1;justify-content:center" aria-label="Remove a glass" disabled={!water} onClick={() => drink(-237)}>−</button><button class="chip" style="background:var(--card2);flex:1;justify-content:center" aria-label="Add a glass" onClick={() => drink(237)}>+</button></span></div>
      <button class="tile" onClick={() => open('sleep')}><span class="row gap6 s b"><Icon n="moon" size={19} />Sleep</span><span class="v num">{n ? dur(asleep(n)) : 'Add'}</span><span class="xs sub">{n ? `${fmtTime(n.start)} to ${fmtTime(n.end)}` : 'Log last night or connect a sleep app'}</span></button>
      <button class="tile" onClick={() => open('fast')}><span class="row gap6 s b"><Icon n="clock" size={19} />Fasting</span><span class="v num">{on ? dur(fh * 60) : 'Off'}</span>{on && <Meter v={fh / fast.h} color="var(--fib)" />}<span class="xs sub">{on ? (fh >= fast.h ? `${fast.h} hour goal reached` : `${dur((fast.h - fh) * 60)} to go`) : 'Start a timer if it suits you'}</span></button>
      <button class="tile" onClick={() => open('weight')}><span class="row gap6 s b"><Icon n="scale" size={19} />Weight</span><span class="v num">{wt(last?.kg ?? kgNow.value, u)} <small>{wu(u)}</small></span><span class="xs sub">{last && wk ? `${last.kg - wk.kg > 0 ? 'Up' : 'Down'} ${wt(Math.abs(last.kg - wk.kg), u)} ${wu(u)} over a week` : 'Log your weight'}</span></button>
      <button class="tile" onClick={() => (s.live ? open('live') : (tab.value = 'train'))}><span class="row gap6 s b"><Icon n="lift" size={19} />Workout</span><span class="v" style="font-size:19px;line-height:1.15">{s.live ? 'In progress' : nx?.name ?? 'Pick a plan'}</span><span class="xs sub">{s.live ? 'Tap to go back to it' : lastS ? `Last: ${fmtDay(new Date(lastS.start).toLocaleDateString('en-CA'), { month: 'short', day: 'numeric' })}` : 'Next up'}</span></button>
    </div>
    {tp.length > 0 && <><div class="sec"><h2>Suggestions</h2></div><div class="card tight">{tp.map((x) => <button class="li" key={x.id} onClick={() => goTip[x.go ?? '']?.()}><span class="t"><b>{x.title}</b><span class="s sub">{x.body}</span></span><Icon n="next" size={18} /></button>)}</div></>}
    <button class="card row" onClick={() => open('digest')}><span class="dot"><Icon n="chart" /></span><span class="grow"><b>Weekly digest</b><br /><span class="s sub">Food, training, sleep and weight, side by side</span></span><Icon n="next" size={18} /></button>
  </div>;
}
