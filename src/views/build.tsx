import { useEffect, useState } from 'preact/hooks';
import { S, set } from '../lib/store';
import type { PItem, Program } from '../lib/types';
import { uid } from '../lib/util';
import { Chips, DragList, ExPic, Icon, Seg, Sheet, Weekdays, closeAll, open, registry, swap, toast } from '../ui/kit';
import { PATTERNS, type Gear, type Joint } from '../data/patterns';
import { exById, exercises, loadExercises, nameOf } from '../lib/exercises';
import { MUSCLES, SPLITS, STYLES, TEMPLATES, alternatives, build, patternOf, spread, type Ask, type Style } from '../lib/split';
import { SET_STYLES } from '../lib/sets';
import { banned, blankPlan, keepAsk, loved, newItem, putProgram, rowText, savedAsk, styleDay, styled, taste } from '../lib/training';
import { buzz } from '../lib/platform';

export const tog = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
type Fields = { a: Ask; up: (x: Partial<Ask>) => void };
const GEAR: [Gear, string][] = [['dumbbell', 'Dumbbells'], ['machine', 'Machines'], ['barbell', 'Barbell'], ['cable', 'Cables'], ['bodyweight', 'Bodyweight'], ['bar', 'Pull-up bar'], ['kettlebell', 'Kettlebells'], ['bands', 'Bands']];

export function GoalStep({ a, up }: Fields) {
  return <><h3>What is the plan for?</h3><div class="two">{(Object.keys(STYLES) as Style[]).map((k) => <button key={k} class={`opt ${a.style === k ? 'on' : ''}`} aria-pressed={a.style === k} onClick={() => up({ style: k })}><span><b>{STYLES[k].name}</b><br /><span class="xs sub">{STYLES[k].line}</span></span></button>)}</div>
    <h3>Experience</h3><Seg label="Experience" v={a.level} set={(level) => up({ level })} o={[[1, 'New'], [2, 'A year or so'], [3, 'Years']]} /></>;
}
export function GearStep({ a, up }: Fields) {
  const now = (g: Gear) => (a.never?.includes(g) ? 'no' : a.like?.includes(g) ? 'like' : a.gear.includes(g) || g === 'bodyweight' ? 'ok' : 'no');
  const pick = (g: Gear, v: string) => up({ gear: v === 'no' ? a.gear.filter((x) => x !== g) : [...new Set([...a.gear, g])], like: v === 'like' ? [...new Set([...(a.like ?? []), g])] : (a.like ?? []).filter((x) => x !== g), never: v === 'no' ? [...new Set([...(a.never ?? []), g])] : (a.never ?? []).filter((x) => x !== g) });
  return <><p class="sub">What do you want to train with? Anything set to No stays out of your plan.</p><div class="card col">{GEAR.map(([g, n]) => <div class="g3" key={g}><b class="s">{n}</b><Seg label={n} v={now(g)} set={(v) => pick(g, v)} o={[['no', 'No'], ['ok', 'Fine'], ['like', 'Prefer']]} /></div>)}</div></>;
}
/** Exercises someone loves or never wants. Saved for good, not only for this plan. */
export function TasteStep() {
  S.value.exNotes; const Part = ({ k, t, sub, ids }: { k: 'fav' | 'never'; t: string; sub: string; ids: string[] }) => <div class="card tight"><h3 style="padding:12px 0 2px">{t}</h3>{ids.map((id) => <div class="li" key={id}><ExPic exId={id} thumb name={nameOf(id)} /><span class="t"><b>{nameOf(id)}</b></span><button class="ib p" aria-label={`Take ${nameOf(id)} off this list`} onClick={() => taste(id, null)}><Icon n="x" size={18} /></button></div>)}{!ids.length && <p class="s sub" style="padding-bottom:4px">{sub}</p>}<button class="li link" onClick={() => open('library', { many: (l: string[]) => l.forEach((id) => taste(id, k)), title: t })}><Icon n="plus" size={19} />Choose exercises</button></div>;
  return <><p class="sub">Optional. You can also do this from any exercise page later.</p><Part k="fav" t="I want these" sub="These are picked first wherever they fit." ids={loved()} /><Part k="never" t="Never these" sub="The plan never uses them, and they are not suggested." ids={banned()} /></>;
}
export function WeekStep({ a, up }: Fields) {
  const fixed = !!a.week, days = (n: number) => up({ days: n, ...(fixed ? { week: spread(n) } : {}) });
  return <><h3>Days a week</h3><Seg label="Days a week" v={a.days} set={days} o={[1, 2, 3, 4, 5, 6, 7].map((n) => [n, String(n)])} />
    <h3>When?</h3><Seg label="When" v={fixed ? 'f' : 'o'} set={(v) => up({ week: v === 'f' ? spread(a.days) : undefined })} o={[['f', 'Set days'], ['o', 'Any day, in order']]} />
    {fixed ? <><Weekdays label="Training days" v={a.week!} set={(w) => w.length && up({ week: w, days: w.length })} /><p class="xs sub">On these days the workout waits on your Today screen until you do it.</p></> : <p class="xs sub">The next workout waits on your Today screen until you do it, whatever the day.</p>}
    <h3>Time per workout</h3><Seg label="Minutes" v={a.minutes} set={(minutes) => up({ minutes })} o={[20, 30, 45, 60, 75, 90].map((n) => [n, `${n}m`])} />
    <h3>How to split the week</h3>{SPLITS.map(([k, n, l]) => <button key={k} class={`opt ${(a.split ?? 'auto') === k ? 'on' : ''}`} style="min-height:58px;padding:10px 16px" aria-pressed={(a.split ?? 'auto') === k} onClick={() => up({ split: k, ...(k === 'own' && !a.groups ? { groups: [['chest', 'triceps'], ['back', 'biceps'], ['quads', 'hams'], ['shoulders', 'abs']] } : {}) })}><span><b>{n}</b><br /><span class="xs sub">{l}</span></span></button>)}
    {a.split === 'own' && Array.from({ length: a.days }, (_, i) => <div class="card col" key={i}><h3>Day {i + 1}</h3><Chips wrap v={a.groups?.[i] ?? []} set={(m) => { const g = Array.from({ length: a.days }, (_, k) => a.groups?.[k] ?? []); g[i] = tog(g[i], m); up({ groups: g }); }} o={MUSCLES.map(([k, n]) => [k, n])} /></div>)}</>;
}
export function FocusStep({ a, up }: Fields) {
  return <><h3>Bring up</h3><p class="xs sub">Up to three. They get more sets and come earlier.</p><Chips wrap v={a.focus} set={(g) => up({ focus: tog(a.focus, g).slice(-3) })} o={[['chest', 'Chest'], ['lats', 'Back'], ['shoulders', 'Shoulders'], ['biceps', 'Biceps'], ['triceps', 'Triceps'], ['quadriceps', 'Quads'], ['hamstrings', 'Hamstrings'], ['glutes', 'Glutes'], ['calves', 'Calves'], ['abdominals', 'Abs'], ['traps', 'Traps'], ['forearms', 'Forearms']]} />
    <h3>Go easy on</h3><p class="xs sub">Lifts that load these joints hard are left out.</p><Chips wrap v={a.avoid} set={(g) => up({ avoid: tog(a.avoid, g) })} o={[['shoulder', 'Shoulders'], ['knee', 'Knees'], ['back', 'Lower back'], ['wrist', 'Wrists'], ['elbow', 'Elbows']] as [Joint, string][]} />{a.avoid.length > 0 && <p class="note">If something hurts, stop and have it looked at.</p>}</>;
}
export function StylePick({ v, set: s }: { v: string; set: (id: string) => void }) {
  return <>{[...SET_STYLES.map((x) => ({ id: x.id, name: x.name, line: x.line, tag: x.max ? 'Uses your max' : '' })), ...S.value.styles.map((x) => ({ id: x.id, name: x.name, line: `Your own, ${x.plan.length} sets`, tag: '' }))].map((x) => <button key={x.id} class={`opt ${v === x.id ? 'on' : ''}`} style="min-height:58px;padding:10px 16px" aria-pressed={v === x.id} onClick={() => s(x.id)}><span class="grow"><b>{x.name}</b><br /><span class="xs sub">{x.line}</span></span>{x.tag && <span class="tag">{x.tag}</span>}</button>)}</>;
}
export const StyleStep = ({ a, up }: Fields) => <><p class="sub">How your sets and weights are laid out. You can change it for any exercise later.</p><StylePick v={a.set ?? 'straight'} set={(x) => up({ set: x })} /></>;

/** The week before it is saved. Every exercise can be swapped right where it stands. */
export function WeekReview({ r, a, set: save }: { r: Program; a: Ask; set: (r: Program) => void }) {
  const [at, sa] = useState(''), fresh: Ask = { ...a, ban: banned(), love: loved() };
  const day = (di: number, f: (items: PItem[]) => PItem[]) => save({ ...r, days: r.days.map((d, j) => (j === di ? { ...d, items: f([...d.items]) } : d)) });
  const put = (di: number, k: number, id: string) => { const old = r.days[di].items[k]; day(di, (l) => l.map((x, j) => (j === k ? styled({ exId: id, name: nameOf(id), sets: old.sets, reps: old.reps, rest: old.rest, kg: 0, section: old.section, target: old.target }, a.set ?? 'straight') : x))); sa(''); buzz(); };
  const gap = (di: number, p: string, id?: string) => save({ ...r, days: r.days.map((d, j) => (j !== di ? d : { ...d, gaps: d.gaps?.filter((x) => x !== p), items: id ? [...d.items, styled({ ...newItem(id, nameOf(id)), plan: undefined, target: PATTERNS[p].label }, a.set ?? 'straight')] : d.items })) });
  return <>{r.days.map((d, di) => <section key={d.id} class="col" aria-label={d.name}><div class="sec"><h2 style="font-size:19px">{d.name}</h2>{d.wd?.length ? <span class="tag">{d.wd.map((w) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][w]).join(', ')}</span> : null}</div>
    <DragList cls="xlist" items={d.items} id={(x) => x.exId ?? x.name} move={(f, t) => { sa(''); day(di, (l) => { const [x] = l.splice(f, 1); l.splice(t, 0, x); return l; }); }} row={(x, k, grip) => {
      const key = d.id + k, on = at === key, p = patternOf(x.exId), alts = on && p ? alternatives(p, fresh, d.items.map((y) => y.exId ?? '')).slice(0, 5) : [];
      return <div class="xr"><div class="hd">{grip}<button class="row grow" style="gap:10px" aria-expanded={on} onClick={() => sa(on ? '' : key)}><ExPic exId={x.exId} thumb name={x.name} /><span class="t"><b>{x.name}</b>{rowText(x).filter((l) => l.kind === 'work').map((l) => <span class="lad" key={l.kind}>{l.text}</span>)}</span><Icon n={on ? 'up' : 'swap'} size={19} /></button></div>
        {on && <div class="xe"><span class="s b">Swap for</span><div class="altl">{alts.map((o) => <button key={o.id} onClick={() => put(di, k, o.id)}><ExPic exId={o.id} thumb name={nameOf(o.id)} /><span class="grow"><b class="s">{nameOf(o.id)}</b><br /><span class="xs sub">{o.why}</span></span></button>)}{!alts.length && <p class="s sub">Nothing else fits your answers here.</p>}</div>
          <div class="cacts"><button onClick={() => open('library', { muscle: exById(x.exId)?.primary[0], pick: (id: string) => put(di, k, id) })}><Icon n="search" size={18} />Search all</button><button onClick={() => open('ex', { id: x.exId })}>How to do it</button><button onClick={() => { const id = x.exId!; taste(id, 'never'); const o = p ? alternatives(p, { ...fresh, ban: [...fresh.ban!, id] }, d.items.map((y) => y.exId ?? ''))[0] : undefined; if (o) put(di, k, o.id); else day(di, (l) => l.filter((_, j) => j !== k)); toast(o ? `Swapped for ${nameOf(o.id)}` : 'Taken out', () => { taste(id, null); save(r); }); }}><Icon n="ban" size={18} />Never this</button><button class="d" onClick={() => { day(di, (l) => l.filter((_, j) => j !== k)); sa(''); toast('Removed', () => save(r)); }}><Icon n="trash" size={18} />Remove</button></div></div>}</div>; }} />
    {(d.gaps ?? []).map((p) => { const wide = alternatives(p, { ...fresh, never: [], gear: [...fresh.gear, 'bodyweight'] }, d.items.map((y) => y.exId ?? ''))[0]; return <div class="note w col" key={p}><span><b>{PATTERNS[p].label}</b> is empty. Nothing fits your equipment, joints and dislikes.</span><div class="cacts"><button onClick={() => open('library', { muscle: PATTERNS[p].muscle, pick: (id: string) => gap(di, p, id) })}>Pick one</button>{wide && <button onClick={() => gap(di, p, wide.id)}>Use {nameOf(wide.id)} anyway</button>}<button onClick={() => gap(di, p)}>Leave it out</button></div></div>; })}
    <button class="link" onClick={() => open('library', { many: (l: string[]) => day(di, (x) => [...x, ...l.map((id) => styled(newItem(id, nameOf(id)), a.set ?? 'straight'))]), title: `Add to ${d.name}` })}><Icon n="plus" size={19} />Add exercises</button></section>)}</>;
}
export const makePlan = (a: Ask): Program => { const r = build({ ...a, ban: banned(), love: loved() }, nameOf); return { ...r, days: r.days.map((d) => styleDay(d, a.set ?? 'straight')) }; };

type Step = 'start' | 'goal' | 'gear' | 'taste' | 'week' | 'focus' | 'style' | 'review';
export const STEPS: Step[] = ['start', 'goal', 'gear', 'taste', 'week', 'focus', 'style', 'review'];
export const STEP_TITLE: Record<Step, string> = { start: 'New plan', goal: 'Your goal', gear: 'Your equipment', taste: 'Likes and dislikes', week: 'Your week', focus: 'Focus and joints', style: 'How you do sets', review: 'Your plan' };
/** The questions between picking a start and looking over the week. Shared with first setup. */
export const Question = ({ step, ...p }: Fields & { step: Step }) => step === 'goal' ? <GoalStep {...p} /> : step === 'gear' ? <GearStep {...p} /> : step === 'taste' ? <TasteStep /> : step === 'week' ? <WeekStep {...p} /> : step === 'focus' ? <FocusStep {...p} /> : step === 'style' ? <StyleStep {...p} /> : null;
export const Templates = ({ pick }: { pick: (a: Partial<Ask>, name: string) => void }) => <div class="card tight">{TEMPLATES.map((t) => <button class="li" key={t.id} onClick={() => pick(t.ask, t.name)}><span class="t"><b>{t.name}</b><span class="xs sub">{t.line}</span></span><Icon n="next" size={18} /></button>)}</div>;

registry.split = ({ from }: { from?: Step }) => {
  const [step, ss] = useState<Step>(from ?? 'start'), [a, sa] = useState<Ask>(savedAsk), [r, sr] = useState<Program | null>(null), i = STEPS.indexOf(step);
  useEffect(() => { loadExercises(); }, []);
  const make = (x: Ask, name?: string) => { const p = makePlan(x); sr(name ? { ...p, name } : p); ss('review'); };
  const use = (p: Program) => { putProgram(p); set(() => ({ active: p.id })); swap('program', { id: p.id }); };
  const title = STEP_TITLE[step];
  if (step === 'start') return <Sheet full title={title}>
    <button class="btn" onClick={() => ss('goal')}><Icon n="spark" size={20} />Build it from my answers</button>
    <div class="two"><button class="btn q" style="background:var(--card)" onClick={() => use(blankPlan())}>Blank plan</button><button class="btn q" style="background:var(--card)" onClick={() => swap('sheet')}>Spreadsheet</button></div>
    <div class="sec"><h2>Ready-made</h2></div><p class="xs sub" style="padding:0 4px">You see the whole week first and can change all of it.</p><Templates pick={(t, name) => { const x = { ...a, focus: [], avoid: a.avoid, ...t, week: spread(t.days ?? a.days) }; sa(x); make(x, name); }} />
    {S.value.programs.length > 0 && <><div class="sec"><h2>Copy one of yours</h2></div><div class="card tight">{S.value.programs.map((p) => <button class="li" key={p.id} onClick={() => use({ ...structuredClone(p), id: uid(), name: `${p.name} copy`, next: 0, days: p.days.map((d) => ({ ...structuredClone(d), id: uid() })) })}><span class="t"><b>{p.name}</b><span class="xs sub">{p.days.length} day{p.days.length > 1 ? 's' : ''}</span></span><Icon n="copy" size={19} /></button>)}</div></>}</Sheet>;
  const last = STEPS[i + 1] === 'review';
  return <Sheet full key={step} title={title} foot={<><button class="btn q" onClick={() => ss(STEPS[i - 1])}>Back</button>{step === 'review' ? <button class="btn" disabled={!r?.days.some((d) => d.items.length)} onClick={() => { const p = { ...r!, days: r!.days.map(({ gaps: _g, ...d }) => d) }; keepAsk(a); putProgram(p); set(() => ({ active: p.id })); closeAll(); toast(`${p.name} is your active plan`, undefined, 'flex'); }}>Use this plan</button> : <button class="btn" disabled={!exercises.value.length} onClick={() => (last ? make(a) : ss(STEPS[i + 1]))}>{last ? 'Show my plan' : 'Continue'}</button>}</>}>
    {step === 'review' && r ? <><p class="sub">Tap an exercise to swap it, or drag to reorder. Nothing is saved until you choose Use this plan.</p><WeekReview r={r} a={a} set={sr} /></> : <Question step={step} a={a} up={(x) => sa((o) => ({ ...o, ...x }))} />}</Sheet>;
};
