import { useEffect, useState } from 'preact/hooks';
import { S, set, plan, today } from '../lib/store';
import { num, wt, wu } from '../lib/util';
import { Icon, F, open } from '../ui/kit';
import { Buddy } from '../ui/Buddy';
import { BuddyPick } from './you';
import { BodyFields, GoalFields } from './goals';
import { GoalStep, GearStep, WeekStep, WeekReview } from './build'; import { savedAsk as firstAsk, putProgram, blankPlan } from '../lib/training';
import { build, type Ask } from '../lib/split';
import { exercises, loadExercises, nameOf } from '../lib/exercises';

type Step = 'hi' | 'buddy' | 'body' | 'goal' | 'train' | 'ask' | 'week' | 'food';
type Mode = 'build' | 'sheet' | 'own' | 'later';
const TITLE: Record<Step, string> = { hi: '', buddy: 'Pick your buddy', body: 'About your body', goal: 'Your goal', train: 'Your training', ask: 'Build your plan', week: 'Your week', food: 'Your calories' };
export function Onboard() {
  const [i, si] = useState(0), [mode, sm] = useState<Mode>('build'), [ask, sa] = useState<Ask | null>(null), [made, sd] = useState(''), s = S.value, p = plan.value; useEffect(() => { loadExercises(); }, []);
  const steps: Step[] = ['hi', 'buddy', 'body', 'goal', 'train', ...(mode === 'build' ? (['ask', 'week'] as Step[]) : []), 'food'], at = steps[i], a = ask ?? firstAsk(), prog = s.programs.find((x) => x.id === s.active);
  const done = () => set((x) => ({ onboarded: true, weights: x.weights.length ? x.weights : [{ day: today.value, kg: x.profile.kg }] }));
  const go = () => {
    if (at === 'food') return done();
    // Rebuild only when an answer changed, so edits to the week survive going back and forth.
    if (at === 'ask') { const k = JSON.stringify(a); if (k !== made || !prog) { const r = build(a, nameOf); set(() => ({ programs: [r], active: r.id })); sd(k); } }
    if (at === 'train') { if (mode === 'sheet' && !s.programs.length) return open('sheet'); if (mode === 'own') { const r = s.programs[0] && !made ? s.programs[0] : blankPlan(); set(() => ({ programs: [r], active: r.id })); sd(''); } if (mode === 'later') { set(() => ({ programs: [], active: undefined })); sd(''); } }
    si(i + 1);
  };
  const pick = (m: Mode) => { if (m !== mode && (m === 'sheet' || mode === 'sheet')) { set(() => ({ programs: [], active: undefined })); sd(''); } sm(m); };
  return <div class="ob"><div class="pg" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i + 1} aria-label="Setup">{steps.map((_, k) => <i key={k} class={k <= i ? 'on' : ''} />)}</div>
    <div class="sb" key={at}>{i > 0 && <h1 style="margin-bottom:2px">{TITLE[at]}</h1>}
      {at === 'hi' && <div class="col" style="margin:auto 0;gap:18px"><div style="align-self:center"><Buddy b={s.buddy} size={190} wave /></div><h1 style="font-size:42px">Food and training, in one place.</h1><p class="sub" style="font-size:17px">Log meals, follow a workout plan, and see how the two add up. Everything stays on this device.</p></div>}
      {at === 'buddy' && <><BuddyPick /><F label="And what should they call you? (optional)"><div class="in" style="background:var(--card)"><input value={s.profile.name} maxLength={30} onInput={(e) => { const name = e.currentTarget.value; set((x) => ({ profile: { ...x.profile, name } })); }} /></div></F></>}
      {at === 'body' && <><p class="sub">These feed the calorie estimate. You can change them any time.</p><BodyFields /></>}
      {at === 'goal' && <><p class="sub">This sets your calories and the kind of training suggested next.</p><GoalFields /></>}
      {at === 'train' && <><p class="sub">You start with no plan. Choose how to make yours.</p>{([['build', 'Build it with me', 'Answer a few questions and get a full week'], ['sheet', 'Import my spreadsheet', 'Excel file or a Google Sheets link'], ['own', 'Make my own', 'Start from a blank plan and add exercises'], ['later', 'Not now', 'Only track food for the moment']] as const).map(([k, t, b]) => <button key={k} class={`opt ${mode === k ? 'on' : ''}`} aria-pressed={mode === k} onClick={() => pick(k)}><span><b>{t}</b><br /><span class="s sub">{b}</span></span></button>)}{mode === 'sheet' && prog && <p class="note" role="status">{prog.name} is in, with {prog.days.length} day{prog.days.length > 1 ? 's' : ''}.</p>}</>}
      {at === 'ask' && <><GoalStep a={a} up={(x) => sa({ ...a, ...x })} /><GearStep a={a} up={(x) => sa({ ...a, ...x })} /><WeekStep a={a} up={(x) => sa({ ...a, ...x })} /></>}
      {at === 'week' && prog && <><p class="sub">Tap any exercise to swap it, change sets, or set a starting weight. Leave the weight empty if you do not know it yet.</p><WeekReview r={prog} a={a} set={putProgram} /></>}
      {at === 'food' && <><div class="card"><p class="num"><span style="font-size:58px;font-weight:780;letter-spacing:-.045em;line-height:1">{num(p.targets.kcal)}</span></p><p class="b">calories a day</p><p class="s sub num" style="margin-top:8px">You likely burn {num(p.low)} to {num(p.high)}.{Math.abs(p.perWeek) > 0.05 ? ` This aims for about ${wt(Math.abs(p.perWeek), s.profile.units)} ${wu(s.profile.units)} ${p.perWeek < 0 ? 'down' : 'up'} a week.` : ''}</p></div><div class="tri">{([['Protein', p.targets.p, 'var(--p)'], ['Carbs', p.targets.c, 'var(--c)'], ['Fat', p.targets.f, 'var(--f)']] as const).map(([l, v, c]) => <div class="card" key={l}><p class="v num">{num(v)} g</p><p class="xs sub row gap6"><i style={{ width: '8px', height: '8px', borderRadius: '4px', background: c }} />{l}</p></div>)}</div>{p.notes.map((n) => <p class="note w" key={n}>{n}</p>)}<p class="note">This is an estimate and can be off by 10% or more. After about two weeks of food and weight logs, the app shows what you actually seem to burn.</p></>}
    </div><div class="ft" style="flex-direction:column"><button class="btn" disabled={at === 'ask' && !exercises.value.length} onClick={go}>{at === 'hi' ? 'Set it up' : at === 'food' ? 'Start' : at === 'ask' ? 'Show my week' : at === 'train' && mode === 'sheet' && !s.programs.length ? 'Choose the file' : 'Continue'}</button>{i > 0 && <button class="link" style="justify-content:center" onClick={() => si(i - 1)}><Icon n="back" size={18} />Back</button>}</div></div>;
}
