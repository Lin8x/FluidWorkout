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
export interface PItem { exId?: string; name: string; sets: number; reps: string; rest: number; kg: number; section?: 'warm' | 'main' | 'extra' | 'cardio'; target?: string; pct?: number; maxKg?: number; note?: string; media?: string; assist?: boolean }
export interface PDay { id: string; name: string; items: PItem[] }
export interface Program { id: string; name: string; style?: string; days: PDay[]; next: number; about?: string }
export interface SetLog { kg: number; reps: number; done: boolean; warm?: boolean }
export interface SItem { exId?: string; name: string; target?: string; rest: number; reps: string; sets: SetLog[]; media?: string; section?: string; assist?: boolean }
export interface Session { id: string; start: number; end?: number; name: string; programId?: string; dayIdx?: number; items: SItem[]; kcal?: number; note?: string }
export interface ExNote { links: { title: string; url: string }[]; media: { key: string; type: string }[]; note?: string; fav?: boolean }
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
  health: { on: boolean; last?: number; write: boolean }; ai: { key: string; model: string }; fdcKey?: string; theme: 'auto' | 'light' | 'dark';
}
