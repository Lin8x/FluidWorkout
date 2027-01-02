/** Movement patterns used by the split builder. Order = preference. `j` = joints the lift loads hard. */
export type Joint = 'shoulder' | 'knee' | 'back' | 'wrist' | 'elbow';
export type Gear = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'bar' | 'bands' | 'kettlebell';
export interface Option { id: string; gear: Gear; j?: Joint[]; lvl?: 1 | 2 | 3; iso?: boolean; timed?: boolean }
const o = (id: string, gear: Gear, j?: Joint[], lvl?: 1 | 2 | 3, x?: Partial<Option>): Option => ({ id, gear, j, lvl, ...x });

export const PATTERNS: Record<string, { label: string; muscle: string; options: Option[] }> = {
  hpush: { label: 'Horizontal push', muscle: 'chest', options: [
    o('Barbell_Bench_Press_-_Medium_Grip', 'barbell', ['shoulder']), o('Dumbbell_Bench_Press', 'dumbbell'), o('Machine_Bench_Press', 'machine'),
    o('Pushups', 'bodyweight', ['wrist']), o('Incline_Push-Up', 'bodyweight'),
    o('Dumbbell_Bench_Press_with_Neutral_Grip', 'dumbbell'), o('Smith_Machine_Bench_Press', 'machine', ['shoulder']), o('Leverage_Chest_Press', 'machine'), o('Cable_Chest_Press', 'cable'), o('Decline_Dumbbell_Bench_Press', 'dumbbell'), o('Decline_Barbell_Bench_Press', 'barbell'), o('One-Arm_Kettlebell_Floor_Press', 'kettlebell'), o('Bench_Press_-_With_Bands', 'bands', ['shoulder']), o('Push-Up_Wide', 'bodyweight', ['wrist', 'shoulder'])] },
  incline: { label: 'Incline push', muscle: 'chest', options: [
    o('Incline_Dumbbell_Press', 'dumbbell'), o('Barbell_Incline_Bench_Press_-_Medium_Grip', 'barbell', ['shoulder']), o('Leverage_Incline_Chest_Press', 'machine'),
    o('Decline_Push-Up', 'bodyweight', ['wrist'], 2),
    o('Incline_Dumbbell_Bench_With_Palms_Facing_In', 'dumbbell'), o('Smith_Machine_Incline_Bench_Press', 'machine', ['shoulder']), o('Incline_Cable_Chest_Press', 'cable'), o('Push-Ups_With_Feet_Elevated', 'bodyweight', ['wrist'], 2)] },
  dip: { label: 'Dip', muscle: 'chest', options: [o('Dips_-_Chest_Version', 'bar', ['shoulder'], 2), o('Bench_Dips', 'bodyweight', ['shoulder']), o('Close-Grip_Push-Up_off_of_a_Dumbbell', 'dumbbell', ['wrist']),
    o('Dip_Machine', 'machine', ['shoulder']), o('Close-Grip_Barbell_Bench_Press', 'barbell', ['wrist'])] },
  vpush: { label: 'Overhead push', muscle: 'shoulders', options: [
    o('Seated_Dumbbell_Press', 'dumbbell', ['shoulder']), o('Standing_Military_Press', 'barbell', ['shoulder', 'back']), o('Leverage_Shoulder_Press', 'machine', ['shoulder']),
    o('Handstand_Push-Ups', 'bodyweight', ['shoulder', 'wrist'], 3), o('Shoulder_Press_-_With_Bands', 'bands', ['shoulder']),
    o('Dumbbell_Shoulder_Press', 'dumbbell', ['shoulder']), o('Arnold_Dumbbell_Press', 'dumbbell', ['shoulder']), o('Seated_Barbell_Military_Press', 'barbell', ['shoulder']), o('Smith_Machine_Overhead_Shoulder_Press', 'machine', ['shoulder']), o('Cable_Shoulder_Press', 'cable', ['shoulder']), o('Two-Arm_Kettlebell_Military_Press', 'kettlebell', ['shoulder'], 2), o('Landmine_Linear_Jammer', 'barbell')] },
  vpull: { label: 'Vertical pull', muscle: 'lats', options: [
    o('Pullups', 'bar', ['elbow'], 2), o('Chin-Up', 'bar', ['elbow'], 2), o('Wide-Grip_Lat_Pulldown', 'cable'), o('Band_Assisted_Pull-Up', 'bar'), o('Close-Grip_Front_Lat_Pulldown', 'cable'),
    o('Underhand_Cable_Pulldowns', 'cable', ['elbow']), o('V-Bar_Pulldown', 'cable'), o('One_Arm_Lat_Pulldown', 'cable'), o('Straight-Arm_Pulldown', 'cable'), o('Wide-Grip_Rear_Pull-Up', 'bar', ['elbow', 'shoulder'], 3), o('Straight-Arm_Dumbbell_Pullover', 'dumbbell', ['shoulder']), o('V-Bar_Pullup', 'bar', ['elbow'], 2)] },
  hpull: { label: 'Row', muscle: 'middle back', options: [
    o('Dumbbell_Incline_Row', 'dumbbell'), o('Seated_Cable_Rows', 'cable'), o('Bent_Over_Barbell_Row', 'barbell', ['back']), o('One-Arm_Dumbbell_Row', 'dumbbell'), o('Inverted_Row', 'bar'),
    o('Bent_Over_Two-Dumbbell_Row', 'dumbbell', ['back']), o('Leverage_Iso_Row', 'machine'), o('Lying_T-Bar_Row', 'machine'), o('T-Bar_Row_with_Handle', 'barbell', ['back']), o('Reverse_Grip_Bent-Over_Rows', 'barbell', ['back']), o('Seated_One-arm_Cable_Pulley_Rows', 'cable'), o('One-Arm_Kettlebell_Row', 'kettlebell'), o('Smith_Machine_Bent_Over_Row', 'machine', ['back'])] },
  squat: { label: 'Squat', muscle: 'quadriceps', options: [
    o('Barbell_Squat', 'barbell', ['knee', 'back'], 2), o('Leg_Press', 'machine', ['knee']), o('Goblet_Squat', 'dumbbell', ['knee']), o('Dumbbell_Squat', 'dumbbell', ['knee']), o('Bodyweight_Squat', 'bodyweight'),
    o('Hack_Squat', 'machine', ['knee']), o('Front_Barbell_Squat', 'barbell', ['knee', 'wrist'], 2), o('Smith_Machine_Squat', 'machine', ['knee']), o('Box_Squat', 'barbell', ['back'], 2), o('Plie_Dumbbell_Squat', 'dumbbell', ['knee']), o('Front_Squats_With_Two_Kettlebells', 'kettlebell', ['knee'], 2), o('Squats_-_With_Bands', 'bands', ['knee'])] },
  hinge: { label: 'Hinge', muscle: 'hamstrings', options: [
    o('Romanian_Deadlift', 'barbell', ['back']), o('Barbell_Deadlift', 'barbell', ['back'], 2), o('Stiff-Legged_Dumbbell_Deadlift', 'dumbbell', ['back']), o('One-Arm_Kettlebell_Swings', 'kettlebell', ['back']), o('Single_Leg_Glute_Bridge', 'bodyweight'),
    o('Sumo_Deadlift', 'barbell', ['back'], 2), o('Good_Morning', 'barbell', ['back'], 2), o('Smith_Machine_Stiff-Legged_Deadlift', 'machine', ['back']), o('Reverse_Hyperextension', 'machine'), o('Band_Good_Morning', 'bands', ['back']), o('Kettlebell_One-Legged_Deadlift', 'kettlebell', ['back'], 2)] },
  glute: { label: 'Hip extension', muscle: 'glutes', options: [o('Barbell_Hip_Thrust', 'barbell'), o('Barbell_Glute_Bridge', 'barbell'), o('Pull_Through', 'cable'), o('Single_Leg_Glute_Bridge', 'bodyweight'),
    o('One-Legged_Cable_Kickback', 'cable', [], 1, { iso: true }), o('Butt_Lift_Bridge', 'bodyweight'), o('Glute_Kickback', 'bodyweight', [], 1, { iso: true }), o('Hip_Extension_with_Bands', 'bands', [], 1, { iso: true }), o('Smith_Machine_Hip_Raise', 'machine')] },
  lunge: { label: 'Single leg', muscle: 'quadriceps', options: [
    o('Dumbbell_Lunges', 'dumbbell', ['knee']), o('Split_Squat_with_Dumbbells', 'dumbbell', ['knee']), o('Dumbbell_Step_Ups', 'dumbbell', ['knee']), o('Bodyweight_Walking_Lunge', 'bodyweight', ['knee']),
    o('Dumbbell_Rear_Lunge', 'dumbbell', ['knee']), o('Barbell_Lunge', 'barbell', ['knee'], 2), o('Barbell_Step_Ups', 'barbell', ['knee'], 2), o('Smith_Single-Leg_Split_Squat', 'machine', ['knee']), o('Split_Squats', 'bodyweight', ['knee']), o('Step-up_with_Knee_Raise', 'bodyweight', ['knee'])] },
  quadiso: { label: 'Quad isolation', muscle: 'quadriceps', options: [o('Leg_Extensions', 'machine', ['knee'], 1, { iso: true }),
    o('Single-Leg_Leg_Extension', 'machine', ['knee'], 1, { iso: true }), o('Weighted_Sissy_Squat', 'barbell', ['knee'], 3, { iso: true })] },
  hamiso: { label: 'Hamstring curl', muscle: 'hamstrings', options: [o('Seated_Leg_Curl', 'machine', [], 1, { iso: true }), o('Lying_Leg_Curls', 'machine', [], 1, { iso: true }), o('Ball_Leg_Curl', 'bodyweight', [], 1, { iso: true }),
    o('Standing_Leg_Curl', 'machine', [], 1, { iso: true }), o('Natural_Glute_Ham_Raise', 'bodyweight', ['knee'], 3, { iso: true })] },
  calf: { label: 'Calves', muscle: 'calves', options: [o('Standing_Calf_Raises', 'machine', [], 1, { iso: true }), o('Standing_Dumbbell_Calf_Raise', 'dumbbell', [], 1, { iso: true }), o('Calf_Raise_On_A_Dumbbell', 'bodyweight', [], 1, { iso: true }),
    o('Seated_Calf_Raise', 'machine', [], 1, { iso: true }), o('Calf_Press_On_The_Leg_Press_Machine', 'machine', [], 1, { iso: true }), o('Standing_Barbell_Calf_Raise', 'barbell', [], 1, { iso: true }), o('Calf_Raises_-_With_Bands', 'bands', [], 1, { iso: true })] },
  fly: { label: 'Chest isolation', muscle: 'chest', options: [o('Cable_Crossover', 'cable', [], 1, { iso: true }), o('Butterfly', 'machine', [], 1, { iso: true }), o('Dumbbell_Flyes', 'dumbbell', ['shoulder'], 1, { iso: true }),
    o('Incline_Dumbbell_Flyes', 'dumbbell', ['shoulder'], 1, { iso: true }), o('Flat_Bench_Cable_Flyes', 'cable', [], 1, { iso: true }), o('Cross_Over_-_With_Bands', 'bands', [], 1, { iso: true })] },
  side: { label: 'Side delts', muscle: 'shoulders', options: [o('Side_Lateral_Raise', 'dumbbell', [], 1, { iso: true }), o('Cable_Seated_Lateral_Raise', 'cable', [], 1, { iso: true }), o('Lateral_Raise_-_With_Bands', 'bands', [], 1, { iso: true }),
    o('Seated_Side_Lateral_Raise', 'dumbbell', [], 1, { iso: true }), o('Standing_Low-Pulley_Deltoid_Raise', 'cable', [], 1, { iso: true }), o('Upright_Barbell_Row', 'barbell', ['shoulder', 'wrist'], 1, { iso: true }), o('Dumbbell_Scaption', 'dumbbell', [], 1, { iso: true })] },
  rear: { label: 'Rear delts', muscle: 'shoulders', options: [o('Face_Pull', 'cable', [], 1, { iso: true }), o('Reverse_Machine_Flyes', 'machine', [], 1, { iso: true }), o('Dumbbell_Lying_Rear_Lateral_Raise', 'dumbbell', [], 1, { iso: true }), o('Band_Pull_Apart', 'bands', [], 1, { iso: true }),
    o('Cable_Rear_Delt_Fly', 'cable', [], 1, { iso: true }), o('Seated_Bent-Over_Rear_Delt_Raise', 'dumbbell', [], 1, { iso: true }), o('Reverse_Flyes', 'dumbbell', [], 1, { iso: true }), o('Back_Flyes_-_With_Bands', 'bands', [], 1, { iso: true }), o('Barbell_Rear_Delt_Row', 'barbell', ['back'], 1, { iso: true })] },
  biceps: { label: 'Biceps', muscle: 'biceps', options: [o('Incline_Dumbbell_Curl', 'dumbbell', [], 1, { iso: true }), o('Barbell_Curl', 'barbell', ['wrist'], 1, { iso: true }), o('Hammer_Curls', 'dumbbell', [], 1, { iso: true }), o('High_Cable_Curls', 'cable', [], 1, { iso: true }),
    o('EZ-Bar_Curl', 'barbell', [], 1, { iso: true }), o('Dumbbell_Bicep_Curl', 'dumbbell', [], 1, { iso: true }), o('Cable_Hammer_Curls_-_Rope_Attachment', 'cable', [], 1, { iso: true }), o('Preacher_Curl', 'barbell', ['elbow'], 1, { iso: true }), o('Machine_Preacher_Curls', 'machine', [], 1, { iso: true }), o('Concentration_Curls', 'dumbbell', [], 1, { iso: true }), o('Standing_Biceps_Cable_Curl', 'cable', [], 1, { iso: true })] },
  triceps: { label: 'Triceps', muscle: 'triceps', options: [o('Triceps_Pushdown_-_Rope_Attachment', 'cable', [], 1, { iso: true }), o('Standing_Dumbbell_Triceps_Extension', 'dumbbell', ['elbow'], 1, { iso: true }), o('EZ-Bar_Skullcrusher', 'barbell', ['elbow'], 1, { iso: true }), o('Push-Ups_-_Close_Triceps_Position', 'bodyweight', ['wrist']),
    o('Triceps_Pushdown', 'cable', [], 1, { iso: true }), o('Cable_Rope_Overhead_Triceps_Extension', 'cable', ['elbow'], 1, { iso: true }), o('Machine_Triceps_Extension', 'machine', [], 1, { iso: true }), o('Tricep_Dumbbell_Kickback', 'dumbbell', [], 1, { iso: true }), o('Lying_Dumbbell_Tricep_Extension', 'dumbbell', ['elbow'], 1, { iso: true }), o('Dips_-_Triceps_Version', 'bar', ['shoulder'], 2), o('Speed_Band_Overhead_Triceps', 'bands', [], 1, { iso: true })] },
  abs: { label: 'Core', muscle: 'abdominals', options: [o('Cable_Crunch', 'cable', [], 1, { iso: true }), o('Hanging_Leg_Raise', 'bar', [], 2, { iso: true }), o('Ab_Crunch_Machine', 'machine', [], 1, { iso: true }), o('Plank', 'bodyweight', [], 1, { iso: true, timed: true }), o('Crunches', 'bodyweight', [], 1, { iso: true }),
    o('Reverse_Crunch', 'bodyweight', [], 1, { iso: true }), o('Dead_Bug', 'bodyweight', [], 1, { iso: true }), o('Russian_Twist', 'bodyweight', ['back'], 1, { iso: true }), o('Side_Bridge', 'bodyweight', ['shoulder'], 1, { iso: true, timed: true }), o('Pallof_Press', 'cable', [], 1, { iso: true }), o('Dumbbell_Side_Bend', 'dumbbell', [], 1, { iso: true }), o('Barbell_Ab_Rollout_-_On_Knees', 'barbell', ['back'], 2, { iso: true })] },
  shrug: { label: 'Shrug', muscle: 'traps', options: [o('Dumbbell_Shrug', 'dumbbell', [], 1, { iso: true }), o('Barbell_Shrug', 'barbell', [], 1, { iso: true }), o('Cable_Shrugs', 'cable', [], 1, { iso: true }), o('Leverage_Shrug', 'machine', [], 1, { iso: true }), o('Upright_Row_-_With_Bands', 'bands', ['shoulder'], 1, { iso: true })] },
  wrist: { label: 'Forearms', muscle: 'forearms', options: [o('Palms-Up_Dumbbell_Wrist_Curl_Over_A_Bench', 'dumbbell', ['wrist'], 1, { iso: true }), o('Palms-Up_Barbell_Wrist_Curl_Over_A_Bench', 'barbell', ['wrist'], 1, { iso: true }), o('Cable_Wrist_Curl', 'cable', ['wrist'], 1, { iso: true }), o('Reverse_Barbell_Curl', 'barbell', [], 1, { iso: true })] },
};

/** Names people (and the spreadsheet) use, mapped to library ids. First match wins. */
export const NAME_HINTS: [RegExp, string][] = [
  [/arm circle/i, 'Arm_Circles'], [/pull[- ]?apart|dislocat/i, 'Band_Pull_Apart'], [/stair/i, 'Stairmaster'], [/treadmill/i, 'Walking_Treadmill'],
  [/incline.*(db|dumbbell).*curl/i, 'Incline_Dumbbell_Curl'], [/^(?!.*dips).*incline.*(db|dumbbell).*press/i, 'Incline_Dumbbell_Press'],
  [/flat.*(db|dumbbell)|(db|dumbbell) bench/i, 'Dumbbell_Bench_Press'], [/chest[- ]supported.*row|incline row/i, 'Dumbbell_Incline_Row'],
  [/(db|dumbbell).*(shoulder|overhead) press/i, 'Seated_Dumbbell_Press'], [/face pull/i, 'Face_Pull'], [/rope.*push ?down|push ?down/i, 'Triceps_Pushdown_-_Rope_Attachment'],
  [/close[- ]grip push|skull/i, 'EZ-Bar_Skullcrusher'], [/ab c\w*unch machine|crunch machine/i, 'Ab_Crunch_Machine'], [/hanging.*raise/i, 'Hanging_Leg_Raise'],
  [/calf raise.*(db|dumbbell)/i, 'Standing_Dumbbell_Calf_Raise'], [/calf/i, 'Standing_Calf_Raises'], [/assisted pull|bw pull/i, 'Band_Assisted_Pull-Up'],
  [/pull ?down/i, 'Wide-Grip_Lat_Pulldown'], [/pull-?\s?up/i, 'Pullups'], [/chin-?\s?up/i, 'Chin-Up'], [/cable row/i, 'Seated_Cable_Rows'], [/lateral raise/i, 'Side_Lateral_Raise'],
  [/overhead.*tricep/i, 'Standing_Dumbbell_Triceps_Extension'], [/cable crunch/i, 'Cable_Crunch'], [/goblet/i, 'Goblet_Squat'], [/romanian|rdl/i, 'Romanian_Deadlift'],
  [/leg press/i, 'Leg_Press'], [/leg ext/i, 'Leg_Extensions'], [/leg curl/i, 'Seated_Leg_Curl'], [/\bdips?\b/i, 'Dips_-_Chest_Version'], [/barbell.*curl/i, 'Barbell_Curl'],
  [/\bbench\b/i, 'Barbell_Bench_Press_-_Medium_Grip'], [/hip thrust/i, 'Barbell_Hip_Thrust'], [/\bsquat/i, 'Barbell_Squat'], [/deadlift/i, 'Barbell_Deadlift'], [/plank/i, 'Plank'], [/push-?\s?ups?/i, 'Pushups'], [/lunge/i, 'Dumbbell_Lunges'],
  [/hammer/i, 'Hammer_Curls'], [/\bcurl/i, 'Barbell_Curl'], [/\brow\b/i, 'One-Arm_Dumbbell_Row'],
];
