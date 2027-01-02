import { useEffect, useState } from 'preact/hooks';
import { S, set, today } from '../lib/store';
import { dayOf, fmtDay, dur } from '../lib/util';
import { Chips, ExPic, Icon, open } from '../ui/kit';
import { BodyMap } from '../ui/Figure';
import { Buddy } from '../ui/Buddy';
import { exercises, loadExercises } from '../lib/exercises';
import { activePlan, blankPlan, ended, minutesOf, putProgram } from '../lib/training';
import { upNext } from '../lib/schedule';
import { freshness, programVolume, weekVolume } from '../lib/insight';
import { Volume } from './goals';
import { Ladder } from './plan';
import { begin } from './live';
import './build'; import './library'; import './sheet'; import './walk';

export function TrainTab() {
  const s = S.value, p = activePlan(), [pick, sp] = useState<number | null>(null), di = p ? (pick ?? upNext()) % p.days.length : 0, d = p?.days[di], [all, sa] = useState(false);
  useEffect(() => { loadExercises(); }, []); exercises.value;
  const fr = freshness(), heat = Object.fromEntries(Object.entries(fr).filter(([, h]) => h < 72).map(([m, h]) => [m, 1 - h / 72])), h = ended(), items = d?.items.filter((i) => i.section !== 'warm') ?? [], last = h[0];
  const own = () => { const b = blankPlan(); putProgram(b); set(() => ({ active: b.id })); open('program', { id: b.id }); };
  return <div class="page"><div class="row btw"><h1>Train</h1><button class="ib" aria-label="Search exercises" onClick={() => open('library')}><Icon n="search" size={22} /></button></div>
    {s.live && <button class="card row" style="background:var(--btn);color:var(--on)" onClick={() => open('live')}><Icon n="play" /><span class="grow"><b>{s.live.name}</b><br /><span class="s" style="opacity:.8">In progress. Tap to go back</span></span><Icon n="next" size={18} /></button>}
    {p && d ? <section class="card col" aria-label="Next workout"><div class="row btw"><button class="link" style="margin:-6px 0" onClick={() => open('programs')}>{p.name}<Icon n="down" size={17} /></button><button class="link" style="margin:-6px 0" onClick={() => open('program', { id: p.id, day: di })}><Icon n="edit" size={18} />Edit</button></div>
      {p.days.length > 1 && <Chips v={di} set={sp} o={p.days.map((x, i) => [i, x.name])} />}<h2>{d.name}</h2>
      <div>{items.slice(0, all ? 99 : 6).map((i, k) => <button class="li" key={k} onClick={() => (i.exId ? open('ex', { id: i.exId }) : open('linkEx', { p, di, k: d.items.indexOf(i) }))}><ExPic exId={i.exId} media={i.exId ? undefined : i.media} thumb name={i.name} /><span class="t"><b>{i.name}</b><Ladder i={i} /></span></button>)}{items.length > 6 && <button class="link" onClick={() => sa(!all)}>{all ? 'Show fewer' : `Show ${items.length - 6} more`}</button>}{!d.items.length && <p class="sub s">No exercises yet. Tap Edit to add some.</p>}</div>
      <button class="btn" disabled={!!s.live || !d.items.length} onClick={() => begin(p, di)}><Icon n="play" size={19} />Start workout</button><button class="link" style="justify-content:center;margin:-6px 0 -8px" onClick={() => open('didIt', { di })}>I already did it</button></section>
      : <section class="card col"><Buddy b={s.buddy} mood="strong" size={90} /><h2>No plan yet</h2><p class="sub">Say what you like to train with and what you never want, or start from a ready-made week.</p><button class="btn" onClick={() => open('split')}>Make my plan</button><button class="btn q" onClick={() => open('sheet')}>Import a spreadsheet</button><button class="btn q" onClick={own}>Start blank</button></section>}
    <div class="acts">{([['split', 'spark', 'New plan'], ['programs', 'edit', 'My plans'], ['maxes', 'lift', 'My maxes'], ['library', 'search', 'Exercises'], ['empty', 'bolt', 'Empty workout'], ['didIt', 'check', 'Log a past one'], ['walk', 'pin', 'Walk or run'], ['history', 'clock', 'History']] as const).map(([k, i, t]) => <button key={k} style="background:var(--card);box-shadow:var(--sh)" onClick={() => (k === 'empty' ? (s.live ? open('live') : begin(null, 0)) : open(k))}><Icon n={i} />{t}</button>)}</div>
    {last && <button class="card row" onClick={() => open('session', { id: last.id })}><span class="grow"><span class="xs sub">Last workout</span><br /><b>{last.name}</b><br /><span class="s sub num">{fmtDay(dayOf(last.start))}{minutesOf(last) != null ? `, ${dur(minutesOf(last)!)}` : ''}</span></span><Icon n="next" size={18} /></button>}
    <section class="card col"><h3>Recently worked</h3><BodyMap heat={heat} size={188} /><p class="xs sub ctr">{Object.keys(heat).length ? 'Darker means trained more recently. It fades over three days.' : 'Finish a workout and the muscles you trained light up.'}</p></section>
    <Volume v={h.length ? weekVolume(today.value) : p ? programVolume(p.id) : {}} title={h.length ? 'Hard sets this week' : 'Hard sets in your plan, per week'} />
  </div>;
}
