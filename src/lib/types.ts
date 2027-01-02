export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];
export interface Nutri { kcal: number; p: number; c: number; f: number; fib?: number | null; sug?: number | null; sat?: number | null; na?: number | null }
export interface Serving { label: string; g: number }
/** A food. `per` values are per 100 g (or 100 ml). */
export interface Food { id: string; name: string; brand?: string; cat?: string; per: Nutri; servings: Serving[]; src: 'usda' | 'off' | 'mine' | 'recipe' | 'ai' | 'web' | 'menu'; note?: string; barcode?: string }
export interface Entry { id: string; day: string; t: number; meal: Meal; name: string; brand?: string; qty?: number; unit?: string; g?: number; n: Nutri; lo?: number; hi?: number; src: string; foodId?: string }
export interface Targets { kcal: number; p: number; c: number; f: number }
export interface Goals {
  mode: 'auto' | 'custom'; unit: 'g' | '%'; custom: Targets; byDay: Partial<Record<number, Targets>>;
  byMeal: Record<Meal, number> | null; addExercise: boolean; netCarbs: boolean; dash: 'macros' | 'heart' | 'carb'; waterMl: number; steps: number;
}
export type GoalKind = 'lose' | 'maintain' | 'gain' | 'recomp';
export interface Profile {
  name: string; sex: 'male' | 'female' | 'other'; birth: string; heightCm: number; kg: number; bodyFat?: number; activity: number; units: 'us' | 'metric';
  goal: GoalKind; rate: number; targetKg?: number; pregnant?: boolean;
}
export interface Buddy { species: string; color: string; wear: string; name: string }
/** One planned set. `pct` is a share (0.75) of the exercise's max, or of the working weight when `of` is 'work'. A fixed `kg` wins over both. */
export type SetKind = 'warm' | 'work' | 'top' | 'back' | 'drop' | 'amrap' | 'timed';
export interface SetSpec { kind: SetKind; reps: string; kg?: number; pct?: number; of?: 'max' | 'work'; rest?: number; every?: number }
export interface MyStyle { id: string; name: string; plan: SetSpec[] }
export interface MaxEntry { kg: number; day: string; how: 'typed' | 'logged' }
/** Sizes of the smallest useful weight change, in the person's own units, per kind of equipment. */
export interface LiftSetup { steps: { us: Record<string, number>; metric: Record<string, number> }; bar: { us: number; metric: number }; style?: string; rest?: number }
/** Anything the person measures about themselves. Built-in ones live in lib/trackers.ts, their own in State.trackers. */
export type TrackKind = 'num' | 'yes' | 'scale' | 'time' | 'pair' | 'list';
export interface Tracker { id: string; name: string; kind: TrackKind; group: 'mind' | 'body' | 'vitals' | 'intake' | 'habits' | 'cycle' | 'own'; unit?: string; goal?: number; per?: 'day' | 'week'; most?: boolean; add?: boolean; step?: number; words?: string[]; items?: string[]; icon?: string; lo?: number; hi?: number }
/** One reading. `v2` is the lower blood pressure number. For checklists `item` names what was ticked. */
export interface Mark { id: string; k: string; day: string; t: number; v: number; v2?: number; item?: string; note?: string; src?: string }
/** A planned day that was skipped, or moved when `to` is set. `id` is the plan day, or 'flex' for plans in any order. */
export interface Moved { day: string; id: string; to?: string }
export interface PItem { exId?: string; name: string; sets: number; reps: string; rest: number; kg: number; section?: 'warm' | 'main' | 'extra' | 'cardio'; target?: string; pct?: number; maxKg?: number; note?: string; media?: string; assist?: boolean; plan?: SetSpec[]; style?: string; wave?: number; ss?: string; kgAt?: number }
/** `wd` holds the weekdays (0 is Sunday) this day is planned for. Without any, the plan is in flexible order. */
export interface PDay { id: string; name: string; items: PItem[]; wd?: number[]; gaps?: string[] }
export interface Program { id: string; name: string; style?: string; days: PDay[]; next: number; about?: string; since?: string }
export interface SetLog { kg: number; reps: number; done: boolean; warm?: boolean; kind?: SetKind; goal?: string; rest?: number; every?: number; feel?: 1 | 2 | 3 }
export interface SItem { exId?: string; name: string; target?: string; rest: number; reps: string; sets: SetLog[]; media?: string; section?: string; assist?: boolean; ss?: string; style?: string; skip?: boolean }
export interface Session { id: string; start: number; end?: number; name: string; programId?: string; dayIdx?: number; items: SItem[]; kcal?: number; note?: string; untimed?: boolean; claimed?: boolean }
export interface ExNote { links: { title: string; url: string }[]; media: { key: string; type: string }[]; note?: string; fav?: boolean; never?: boolean }
export interface CustomEx { id: string; name: string; equipment: string; primary: string[]; steps: string[] }
export interface Walk { id: string; start: number; end: number; m: number; steps: number; kcal: number; path: [number, number][]; kind: 'walk' | 'run' | 'ride' }
export interface Night { id: string; start: number; end: number; deep?: number; rem?: number; light?: number; awake?: number; src: string; feel?: number }
export interface Photo { id: string; day: string; pose: 'front' | 'side' | 'back'; key: string }
export interface Lab { id: string; day: string; name: string; rows: { key: string; label: string; value: number; unit: string; lo?: number; hi?: number }[] }
export interface Recipe { id: string; name: string; serves: number; mins: number; tags: string[]; parts: [string, number][]; steps: string[]; mine?: boolean; fav?: boolean; foods?: Food[] }
export interface State {
  v: 1; onboarded: boolean; sample?: boolean; profile: Profile; buddy: Buddy; goals: Goals; log: Entry[]; foods: Food[]; favs: string[]; meals: { id: string; name: string; items: Entry[] }[];
  recipes: Recipe[]; weights: { day: string; kg: number; src?: string }[]; photos: Photo[]; photoPlan: { every: number; unit: 'day' | 'week' | 'month'; remind: boolean };
  programs: Program[]; active?: string; sessions: Session[]; live?: Session; exNotes: Record<string, ExNote>; customEx: CustomEx[]; walks: Walk[];
  steps: Record<string, { n: number; src: string }>; burn: Record<string, number>; nights: Night[]; fasts: { start: number; end?: number; h: number }[]; water: Record<string, number>; labs: Lab[];
  health: { on: boolean; last?: number; write: boolean }; ai: { key: string; model: string }; trackers: Tracker[]; marks: Mark[]; track: { on: Record<string, boolean>; order: string[] }; moved: Moved[]; maxes: Record<string, MaxEntry[]>; styles: MyStyle[]; lift: LiftSetup; ask?: unknown; fdcKey?: string; theme: 'auto' | 'light' | 'dark';
}
