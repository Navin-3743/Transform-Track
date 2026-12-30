import type { CardioType, MuscleGroup, WorkoutTemplate } from '../types/fittrack';

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Legs',
  'Core',
  'Full body',
];

export const CARDIO_TYPES: CardioType[] = [
  'Treadmill',
  'Stationary cycling',
  'Elliptical',
  'Walking',
  'Running',
  'Stair climber',
  'Rowing machine',
];

export const EXERCISE_CATALOG: Array<{ name: string; muscleGroup: MuscleGroup }> = [
  // Chest
  { name: 'Barbell Bench Press', muscleGroup: 'Chest' },
  { name: 'Incline Dumbbell Press', muscleGroup: 'Chest' },
  { name: 'Flat Dumbbell Press', muscleGroup: 'Chest' },
  { name: 'Cable Chest Fly', muscleGroup: 'Chest' },
  { name: 'Machine Chest Press', muscleGroup: 'Chest' },
  { name: 'Push-ups', muscleGroup: 'Chest' },
  { name: 'Dips (Chest focus)', muscleGroup: 'Chest' },
  // Back
  { name: 'Lat Pulldown', muscleGroup: 'Back' },
  { name: 'Seated Cable Row', muscleGroup: 'Back' },
  { name: 'Barbell Bent-Over Row', muscleGroup: 'Back' },
  { name: 'Single-Arm Dumbbell Row', muscleGroup: 'Back' },
  { name: 'Assisted Pull-ups', muscleGroup: 'Back' },
  { name: 'Face Pull', muscleGroup: 'Back' },
  { name: 'Conventional Deadlift', muscleGroup: 'Back' },
  // Shoulders
  { name: 'Overhead Dumbbell Press', muscleGroup: 'Shoulders' },
  { name: 'Lateral Raise', muscleGroup: 'Shoulders' },
  { name: 'Rear Delt Fly', muscleGroup: 'Shoulders' },
  { name: 'Arnold Press', muscleGroup: 'Shoulders' },
  { name: 'Barbell Overhead Press', muscleGroup: 'Shoulders' },
  // Biceps
  { name: 'Barbell Curl', muscleGroup: 'Biceps' },
  { name: 'Incline Dumbbell Curl', muscleGroup: 'Biceps' },
  { name: 'Hammer Curl', muscleGroup: 'Biceps' },
  { name: 'Preacher Curl', muscleGroup: 'Biceps' },
  // Triceps
  { name: 'Rope Tricep Pushdown', muscleGroup: 'Triceps' },
  { name: 'Overhead Cable Extension', muscleGroup: 'Triceps' },
  { name: 'Close-Grip Bench Press', muscleGroup: 'Triceps' },
  { name: 'Skull Crushers', muscleGroup: 'Triceps' },
  // Legs
  { name: 'Barbell Back Squat', muscleGroup: 'Legs' },
  { name: 'Leg Press', muscleGroup: 'Legs' },
  { name: 'Romanian Deadlift', muscleGroup: 'Legs' },
  { name: 'Leg Extension', muscleGroup: 'Legs' },
  { name: 'Seated Leg Curl', muscleGroup: 'Legs' },
  { name: 'Walking Lunges', muscleGroup: 'Legs' },
  { name: 'Standing Calf Raise', muscleGroup: 'Legs' },
  { name: 'Goblet Squat', muscleGroup: 'Legs' },
  // Core
  { name: 'Hanging Knee Raise', muscleGroup: 'Core' },
  { name: 'Cable Woodchopper', muscleGroup: 'Core' },
  { name: 'Plank', muscleGroup: 'Core' },
  { name: 'Ab Wheel Rollout', muscleGroup: 'Core' },
  // Full body
  { name: 'Kettlebell Swing', muscleGroup: 'Full body' },
  { name: 'Farmer Carry', muscleGroup: 'Full body' },
];

export const DEFAULT_WORKOUT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'wt-push',
    name: 'Push Day (Chest, Shoulders, Triceps)',
    exercises: [
      { name: 'Barbell Bench Press', muscleGroup: 'Chest', sets: 4, reps: 8, restSeconds: 120 },
      { name: 'Incline Dumbbell Press', muscleGroup: 'Chest', sets: 3, reps: 10, restSeconds: 90 },
      { name: 'Overhead Dumbbell Press', muscleGroup: 'Shoulders', sets: 3, reps: 10, restSeconds: 90 },
      { name: 'Lateral Raise', muscleGroup: 'Shoulders', sets: 4, reps: 15, restSeconds: 60 },
      { name: 'Rope Tricep Pushdown', muscleGroup: 'Triceps', sets: 3, reps: 12, restSeconds: 60 },
    ],
    cardio: [{ type: 'Treadmill', durationMin: 30, intensity: 'moderate' }],
  },
  {
    id: 'wt-pull',
    name: 'Pull Day (Back, Biceps)',
    exercises: [
      { name: 'Lat Pulldown', muscleGroup: 'Back', sets: 4, reps: 10, restSeconds: 90 },
      { name: 'Seated Cable Row', muscleGroup: 'Back', sets: 4, reps: 10, restSeconds: 90 },
      { name: 'Single-Arm Dumbbell Row', muscleGroup: 'Back', sets: 3, reps: 12, restSeconds: 75 },
      { name: 'Face Pull', muscleGroup: 'Back', sets: 3, reps: 15, restSeconds: 60 },
      { name: 'Hammer Curl', muscleGroup: 'Biceps', sets: 3, reps: 12, restSeconds: 60 },
    ],
    cardio: [{ type: 'Stationary cycling', durationMin: 30, intensity: 'moderate' }],
  },
  {
    id: 'wt-legs',
    name: 'Legs & Core',
    exercises: [
      { name: 'Leg Press', muscleGroup: 'Legs', sets: 4, reps: 10, restSeconds: 120 },
      { name: 'Romanian Deadlift', muscleGroup: 'Legs', sets: 3, reps: 10, restSeconds: 120 },
      { name: 'Leg Extension', muscleGroup: 'Legs', sets: 3, reps: 12, restSeconds: 75 },
      { name: 'Seated Leg Curl', muscleGroup: 'Legs', sets: 3, reps: 12, restSeconds: 75 },
      { name: 'Standing Calf Raise', muscleGroup: 'Legs', sets: 4, reps: 15, restSeconds: 60 },
      { name: 'Plank', muscleGroup: 'Core', sets: 3, reps: 60, restSeconds: 60 },
    ],
    cardio: [{ type: 'Elliptical', durationMin: 20, intensity: 'low' }],
  },
];
