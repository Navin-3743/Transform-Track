import type {
  FitTrackDB,
  FoodLogEntry,
  Habit,
  HabitLog,
  MealPlanItem,
  MealTemplate,
  Recipe,
  SleepLog,
  StepLog,
  WaterLog,
  WeightLog,
  WorkoutLog,
} from '../src/types/fittrack';
import { DEFAULT_WORKOUT_TEMPLATES } from '../src/data/exercises';
import { SEED_FOODS } from '../src/data/foods';
import { addDays, getLocalDateString } from '../src/utils/date';
import { calculateFoodNutrition, calculateMifflinTargets, calculateRecipeNutrition } from '../src/utils/nutrition';

const findFood = (id: string) => SEED_FOODS.find((f) => f.id === id) ?? SEED_FOODS[0];

function makeFoodLog(
  id: string,
  date: string,
  time: string,
  mealCategory: FoodLogEntry['mealCategory'],
  foodId: string,
  quantity: number,
  unitOverride?: FoodLogEntry['unit'],
  cookingOilMl = 0
): FoodLogEntry {
  const f = findFood(foodId);
  const unit = unitOverride ?? f.servingUnit;
  const grams = unit === 'g' || unit === 'ml' ? quantity : quantity * f.gramsPerUnit;
  const n = calculateFoodNutrition(f, grams, cookingOilMl);
  return {
    id,
    date,
    time,
    mealCategory,
    foodId: f.id,
    foodName: f.name,
    category: f.category,
    dietType: f.dietType,
    imageUrl: f.imageUrl,
    quantity,
    unit,
    gramsEquivalent: Math.round(grams * 10) / 10,
    prepMethod: f.prepMethod ?? 'raw',
    rawOrCooked: f.rawOrCooked,
    calories: n.calories,
    proteinG: n.proteinG,
    carbsG: n.carbsG,
    fatG: n.fatG,
    fiberG: n.fiberG,
    sugarG: n.sugarG,
    sodiumMg: n.sodiumMg,
    cookingOilMl,
    createdAt: `${date}T${time}:00+05:30`,
  };
}

export function createInitialDB(todayOverride?: string): FitTrackDB {
  const timezone = 'Asia/Kolkata';
  const today = todayOverride ?? getLocalDateString(new Date(), timezone);

  const profile: FitTrackDB['profile'] = {
    name: 'Aarav',
    age: 20,
    gender: 'male',
    heightCm: 184,
    startingWeightKg: 141.6,
    currentWeightKg: 140.0,
    targetWeightKg: 95.0,
    primaryGoal: 'Sustainable fat loss',
    secondaryGoal: 'Muscle preservation and strength improvement',
    workoutDaysPerWeek: 6,
    weightTrainingMinutes: 60,
    cardioMinutes: 60,
    outsideGymActivity: 'sedentary',
    weeklyLossRateKg: 0.75,
    dietaryPreference: 'veg_and_non_veg',
    units: 'metric',
    currency: 'INR',
    timezone,
    avatarUrl: '/src/assets/images/avatar_user_profile_1798615174126.jpg',
  };

  const calc = calculateMifflinTargets({
    age: profile.age,
    gender: profile.gender,
    heightCm: profile.heightCm,
    weightKg: profile.currentWeightKg,
    outsideGymActivity: profile.outsideGymActivity,
    workoutDaysPerWeek: profile.workoutDaysPerWeek,
    weeklyLossRateKg: profile.weeklyLossRateKg,
    goalWeightKg: profile.targetWeightKg,
  });

  const goals: FitTrackDB['goals'] = {
    calories: calc.targetCalories,
    proteinG: calc.proteinG,
    carbsG: calc.carbsG,
    fatG: calc.fatG,
    fiberG: calc.fiberG,
    waterMl: 4000,
    steps: 8500,
    sleepHours: 7.5,
  };

  // Sample Air-fried Chicken recipe from specification
  const recipeIngDefs = [
    { foodId: 'pr-chicken-breast-raw', grams: 300 },
    { foodId: 'sn-oil-cooking', grams: 5 },
    { foodId: 'sn-besan', grams: 10 },
    { foodId: 'sn-masala-powder', grams: 5 },
    { foodId: 'dy-curd-whole', grams: 20 },
  ];
  const recipeIngredients = recipeIngDefs.map(({ foodId, grams }) => {
    const f = findFood(foodId);
    const n = calculateFoodNutrition(f, grams);
    return {
      foodId: f.id,
      foodName: f.name,
      grams,
      ...n,
    };
  });
  const recTotals = calculateRecipeNutrition(recipeIngredients, 240, 2);
  const recipes: Recipe[] = [
    {
      id: 'rec-airfried-chicken',
      name: 'Air-fried Chicken Breast',
      description: 'Crispy spiced high-protein air-fried chicken coated lightly with besan, curd, and masala.',
      ingredients: recipeIngredients,
      cookedWeightG: 240,
      servings: 2,
      totalCalories: recTotals.total.calories,
      totalProteinG: recTotals.total.proteinG,
      totalCarbsG: recTotals.total.carbsG,
      totalFatG: recTotals.total.fatG,
      totalFiberG: recTotals.total.fiberG,
      totalSugarG: recTotals.total.sugarG,
      totalSodiumMg: recTotals.total.sodiumMg,
      createdAt: `${addDays(today, -10)}T12:00:00+05:30`,
    },
  ];

  // Meal Templates requested by user
  const buildTemplate = (
    id: string,
    name: string,
    mealCategory: MealTemplate['mealCategory'],
    defs: Array<{ foodId: string; quantity: number; unit: MealTemplate['items'][number]['unit'] }>
  ): MealTemplate => {
    const items = defs.map((d) => {
      const f = findFood(d.foodId);
      const grams = d.unit === 'g' || d.unit === 'ml' ? d.quantity : d.quantity * f.gramsPerUnit;
      const n = calculateFoodNutrition(f, grams);
      return {
        foodId: f.id,
        foodName: f.name,
        quantity: d.quantity,
        unit: d.unit,
        gramsEquivalent: Math.round(grams * 10) / 10,
        calories: n.calories,
        proteinG: n.proteinG,
        carbsG: n.carbsG,
        fatG: n.fatG,
        fiberG: n.fiberG,
      };
    });
    return {
      id,
      name,
      mealCategory,
      items,
      totalCalories: Math.round(items.reduce((s, i) => s + i.calories, 0)),
      totalProteinG: Math.round(items.reduce((s, i) => s + i.proteinG, 0) * 10) / 10,
      totalCarbsG: Math.round(items.reduce((s, i) => s + i.carbsG, 0) * 10) / 10,
      totalFatG: Math.round(items.reduce((s, i) => s + i.fatG, 0) * 10) / 10,
      totalFiberG: Math.round(items.reduce((s, i) => s + i.fiberG, 0) * 10) / 10,
      createdAt: `${addDays(today, -12)}T08:00:00+05:30`,
    };
  };

  const mealTemplates: MealTemplate[] = [
    buildTemplate('mt-breakfast', 'My Breakfast', 'breakfast', [
      { foodId: 'bf-oats-plain', quantity: 60, unit: 'g' },
      { foodId: 'fr-pomegranate', quantity: 80, unit: 'g' },
      { foodId: 'fr-banana-red', quantity: 1, unit: 'piece' },
      { foodId: 'fr-apple', quantity: 1, unit: 'piece' },
      { foodId: 'sn-dark-choc-70', quantity: 15, unit: 'g' },
    ]),
    buildTemplate('mt-lunch', 'My Lunch', 'lunch', [
      { foodId: 'cb-rice-white-cooked', quantity: 200, unit: 'g' },
      { foodId: 'pr-chicken-breast-airfried', quantity: 180, unit: 'g' },
      { foodId: 'vg-mixed-veg-boiled', quantity: 150, unit: 'g' },
      { foodId: 'pr-egg-whole-boiled', quantity: 1, unit: 'piece' },
      { foodId: 'pr-egg-white', quantity: 3, unit: 'piece' },
      { foodId: 'dy-curd-lowfat', quantity: 120, unit: 'g' },
    ]),
    buildTemplate('mt-pre', 'Pre-Workout', 'pre_workout', [
      { foodId: 'fr-banana-red', quantity: 1, unit: 'piece' },
      { foodId: 'dr-black-coffee', quantity: 240, unit: 'ml' },
    ]),
    buildTemplate('mt-post', 'Post-Workout', 'post_workout', [
      { foodId: 'pr-chicken-breast-grilled', quantity: 150, unit: 'g' },
      { foodId: 'pr-egg-whole-boiled', quantity: 2, unit: 'piece' },
    ]),
  ];

  // Seed 14 days of food logs so charts & "copy yesterday" work immediately
  const foodLogs: FoodLogEntry[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = addDays(today, -i);
    const isToday = i === 0;
    const riceAmt = i % 2 === 0 ? 200 : 180;
    foodLogs.push(
      makeFoodLog(`fl-${d}-1`, d, '08:15', 'breakfast', 'bf-oats-plain', 60, 'g'),
      makeFoodLog(`fl-${d}-2`, d, '08:15', 'breakfast', 'fr-pomegranate', 80, 'g'),
      makeFoodLog(`fl-${d}-3`, d, '08:20', 'breakfast', 'fr-banana-red', 1, 'piece'),
      makeFoodLog(`fl-${d}-4`, d, '08:20', 'breakfast', 'sn-dark-choc-70', 12, 'g'),
      makeFoodLog(`fl-${d}-5`, d, '13:10', 'lunch', 'cb-rice-white-cooked', riceAmt, 'g'),
      makeFoodLog(`fl-${d}-6`, d, '13:10', 'lunch', 'pr-chicken-breast-airfried', 180, 'g', 5),
      makeFoodLog(`fl-${d}-7`, d, '13:15', 'lunch', 'vg-mixed-veg-boiled', 150, 'g'),
      makeFoodLog(`fl-${d}-8`, d, '13:15', 'lunch', 'pr-egg-whole-boiled', 1, 'piece'),
      makeFoodLog(`fl-${d}-9`, d, '13:15', 'lunch', 'pr-egg-white', 3, 'piece'),
      makeFoodLog(`fl-${d}-10`, d, '13:20', 'lunch', 'dy-curd-lowfat', 120, 'g'),
      makeFoodLog(`fl-${d}-11`, d, '16:30', 'pre_workout', 'fr-banana-red', 1, 'piece'),
      makeFoodLog(`fl-${d}-12`, d, '16:35', 'pre_workout', 'dr-black-coffee', 240, 'ml')
    );
    if (!isToday) {
      foodLogs.push(
        makeFoodLog(`fl-${d}-13`, d, '19:15', 'post_workout', 'pr-whey-isolate', 1, 'scoop'),
        makeFoodLog(`fl-${d}-14`, d, '21:00', 'dinner', i % 2 === 0 ? 'pr-paneer-tikka' : 'pr-chicken-breast-grilled', i % 2 === 0 ? 150 : 180, 'g'),
        makeFoodLog(`fl-${d}-15`, d, '21:05', 'dinner', 'cb-chapati', 2, 'piece'),
        makeFoodLog(`fl-${d}-16`, d, '21:05', 'dinner', 'vg-cucumber', 150, 'g')
      );
    } else {
      // Keep today partially logged so user sees remaining calories clearly
      foodLogs.push(
        makeFoodLog(`fl-${d}-13`, d, '19:00', 'evening_snack', 'pr-whey-isolate', 1, 'scoop')
      );
    }
  }

  // Water logs (14 days)
  const waterLogs: WaterLog[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = addDays(today, -i);
    if (i === 0) {
      waterLogs.push(
        { id: `wl-${d}-1`, date: d, time: '07:30', amountMl: 500, beverageType: 'water', label: 'Morning water', calories: 0, createdAt: `${d}T07:30:00+05:30` },
        { id: `wl-${d}-2`, date: d, time: '10:15', amountMl: 750, beverageType: 'water', label: 'Work bottle', calories: 0, createdAt: `${d}T10:15:00+05:30` },
        { id: `wl-${d}-3`, date: d, time: '13:30', amountMl: 500, beverageType: 'water', label: 'After lunch', calories: 0, createdAt: `${d}T13:30:00+05:30` },
        { id: `wl-${d}-4`, date: d, time: '17:30', amountMl: 750, beverageType: 'electrolyte', label: 'Workout hydration', calories: 20, createdAt: `${d}T17:30:00+05:30` }
      );
    } else {
      waterLogs.push(
        { id: `wl-${d}-1`, date: d, time: '08:00', amountMl: 1000, beverageType: 'water', label: 'Morning', calories: 0, createdAt: `${d}T08:00:00+05:30` },
        { id: `wl-${d}-2`, date: d, time: '13:00', amountMl: 1250, beverageType: 'water', label: 'Midday', calories: 0, createdAt: `${d}T13:00:00+05:30` },
        { id: `wl-${d}-3`, date: d, time: '18:00', amountMl: 1250 + (i % 3) * 250, beverageType: 'water', label: 'Evening', calories: 0, createdAt: `${d}T18:00:00+05:30` }
      );
    }
  }

  // Weight logs (21 days trending smoothly from 141.6 down to 140.0 kg)
  const weightTrend = [
    141.6, 141.5, 141.7, 141.3, 141.2, 141.1, 141.2,
    140.9, 140.8, 141.0, 140.7, 140.5, 140.6, 140.4,
    140.5, 140.3, 140.2, 140.3, 140.1, 140.1, 140.0,
  ];
  const weightLogs: WeightLog[] = weightTrend.map((w, idx) => {
    const d = addDays(today, idx - (weightTrend.length - 1));
    return {
      id: `wt-${d}`,
      date: d,
      time: '07:05',
      weightKg: w,
      notes: idx === weightTrend.length - 1 ? 'Morning fasted weigh-in' : undefined,
      createdAt: `${d}T07:05:00+05:30`,
    };
  });

  // Body measurements (bi-weekly)
  const measurements: FitTrackDB['measurements'] = [
    {
      id: 'bm-1',
      date: addDays(today, -21),
      waistCm: 128.0,
      chestCm: 124.5,
      neckCm: 43.0,
      hipsCm: 122.0,
      leftArmCm: 41.0,
      rightArmCm: 41.4,
      leftThighCm: 72.0,
      rightThighCm: 72.5,
      leftCalfCm: 44.0,
      rightCalfCm: 44.2,
      notes: 'Baseline measurements',
      createdAt: `${addDays(today, -21)}T07:20:00+05:30`,
    },
    {
      id: 'bm-2',
      date: addDays(today, -7),
      waistCm: 126.4,
      chestCm: 123.8,
      neckCm: 42.6,
      hipsCm: 120.8,
      leftArmCm: 40.9,
      rightArmCm: 41.2,
      leftThighCm: 71.2,
      rightThighCm: 71.6,
      leftCalfCm: 44.0,
      rightCalfCm: 44.1,
      notes: 'Steady waist reduction',
      createdAt: `${addDays(today, -7)}T07:20:00+05:30`,
    },
  ];

  // Workouts (past 10 days, 6 days/week rhythm)
  const workouts: WorkoutLog[] = [
    {
      id: `wo-${addDays(today, -4)}`,
      date: addDays(today, -4),
      title: 'Push Day (Chest, Shoulders, Triceps)',
      isRestDay: false,
      durationMin: 115,
      completed: true,
      exercises: [
        {
          id: 'ex-1',
          name: 'Barbell Bench Press',
          muscleGroup: 'Chest',
          restSeconds: 120,
          sets: [
            { id: 's1', reps: 10, weightKg: 60, completed: true },
            { id: 's2', reps: 8, weightKg: 70, completed: true },
            { id: 's3', reps: 8, weightKg: 70, completed: true },
          ],
        },
        {
          id: 'ex-2',
          name: 'Incline Dumbbell Press',
          muscleGroup: 'Chest',
          restSeconds: 90,
          sets: [
            { id: 's4', reps: 12, weightKg: 22.5, completed: true },
            { id: 's5', reps: 10, weightKg: 25, completed: true },
            { id: 's6', reps: 10, weightKg: 25, completed: true },
          ],
        },
      ],
      cardio: [{ id: 'c-1', type: 'Treadmill', durationMin: 55, distanceKm: 4.1, speedKmh: 4.5, inclinePct: 5, intensity: 'moderate', estimatedCalories: 610 }],
      createdAt: `${addDays(today, -4)}T18:00:00+05:30`,
    },
    {
      id: `wo-${addDays(today, -3)}`,
      date: addDays(today, -3),
      title: 'Pull Day (Back, Biceps)',
      isRestDay: false,
      durationMin: 120,
      completed: true,
      exercises: [
        {
          id: 'ex-3',
          name: 'Lat Pulldown',
          muscleGroup: 'Back',
          restSeconds: 90,
          sets: [
            { id: 's7', reps: 12, weightKg: 55, completed: true },
            { id: 's8', reps: 10, weightKg: 62.5, completed: true },
            { id: 's9', reps: 10, weightKg: 62.5, completed: true },
          ],
        },
        {
          id: 'ex-4',
          name: 'Seated Cable Row',
          muscleGroup: 'Back',
          restSeconds: 90,
          sets: [
            { id: 's10', reps: 12, weightKg: 55, completed: true },
            { id: 's11', reps: 10, weightKg: 60, completed: true },
          ],
        },
      ],
      cardio: [{ id: 'c-2', type: 'Stationary cycling', durationMin: 60, distanceKm: 18.5, intensity: 'moderate', estimatedCalories: 680 }],
      createdAt: `${addDays(today, -3)}T18:00:00+05:30`,
    },
    {
      id: `wo-${addDays(today, -2)}`,
      date: addDays(today, -2),
      title: 'Legs & Core',
      isRestDay: false,
      durationMin: 110,
      completed: true,
      exercises: [
        {
          id: 'ex-5',
          name: 'Leg Press',
          muscleGroup: 'Legs',
          restSeconds: 120,
          sets: [
            { id: 's12', reps: 12, weightKg: 120, completed: true },
            { id: 's13', reps: 10, weightKg: 140, completed: true },
            { id: 's14', reps: 10, weightKg: 140, completed: true },
          ],
        },
      ],
      cardio: [{ id: 'c-3', type: 'Elliptical', durationMin: 50, distanceKm: 4.8, intensity: 'moderate', estimatedCalories: 540 }],
      createdAt: `${addDays(today, -2)}T18:00:00+05:30`,
    },
    {
      id: `wo-${addDays(today, -1)}`,
      date: addDays(today, -1),
      title: 'Active Rest Day',
      isRestDay: true,
      durationMin: 30,
      completed: true,
      exercises: [],
      cardio: [{ id: 'c-4', type: 'Walking', durationMin: 30, distanceKm: 2.3, intensity: 'low', estimatedCalories: 195 }],
      notes: 'Recovery walk and stretching.',
      createdAt: `${addDays(today, -1)}T18:30:00+05:30`,
    },
    {
      id: `wo-${today}`,
      date: today,
      title: 'Push Day (Chest, Shoulders, Triceps)',
      isRestDay: false,
      durationMin: 120,
      completed: true,
      exercises: [
        {
          id: 'ex-6',
          name: 'Barbell Bench Press',
          muscleGroup: 'Chest',
          restSeconds: 120,
          sets: [
            { id: 's15', reps: 10, weightKg: 62.5, completed: true },
            { id: 's16', reps: 8, weightKg: 72.5, completed: true },
            { id: 's17', reps: 8, weightKg: 72.5, completed: true },
          ],
        },
        {
          id: 'ex-7',
          name: 'Overhead Dumbbell Press',
          muscleGroup: 'Shoulders',
          restSeconds: 90,
          sets: [
            { id: 's18', reps: 10, weightKg: 17.5, completed: true },
            { id: 's19', reps: 10, weightKg: 20, completed: true },
            { id: 's20', reps: 9, weightKg: 20, completed: true },
          ],
        },
      ],
      cardio: [{ id: 'c-5', type: 'Treadmill', durationMin: 60, distanceKm: 4.5, speedKmh: 4.5, inclinePct: 5, intensity: 'moderate', estimatedCalories: 660 }],
      createdAt: `${today}T18:30:00+05:30`,
    },
  ];

  // Sleep & Steps (14 days)
  const sleepLogs: SleepLog[] = [];
  const stepLogs: StepLog[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = addDays(today, -i);
    const hrs = [7.2, 6.8, 7.6, 7.5, 6.5, 8.0, 7.4][i % 7];
    sleepLogs.push({
      id: `sl-${d}`,
      date: d,
      bedtime: '23:15',
      wakeTime: '06:45',
      durationHours: hrs,
      quality: hrs >= 7.4 ? 4 : 3,
      energyLevel: hrs >= 7.4 ? 4 : 3,
      muscleSoreness: (i % 3) + 1,
      stressLevel: 2,
      createdAt: `${d}T06:50:00+05:30`,
    });
    stepLogs.push({
      id: `st-${d}`,
      date: d,
      steps: i === 0 ? 7420 : 6800 + ((i * 530) % 3400),
      source: 'manual',
      createdAt: `${d}T20:00:00+05:30`,
    });
  }

  // Default Habits requested by user
  const habits: Habit[] = [
    { id: 'hb-1', title: 'Log breakfast', category: 'nutrition', isActive: true, createdAt: today },
    { id: 'hb-2', title: 'Log lunch', category: 'nutrition', isActive: true, createdAt: today },
    { id: 'hb-3', title: 'Log dinner', category: 'nutrition', isActive: true, createdAt: today },
    { id: 'hb-4', title: 'Complete protein target', category: 'nutrition', isActive: true, createdAt: today },
    { id: 'hb-5', title: 'Stay within calorie target', category: 'nutrition', isActive: true, createdAt: today },
    { id: 'hb-6', title: 'Complete water target', category: 'hydration', isActive: true, createdAt: today },
    { id: 'hb-7', title: 'Complete workout or planned rest', category: 'fitness', isActive: true, createdAt: today },
    { id: 'hb-8', title: 'Record steps', category: 'fitness', isActive: true, createdAt: today },
    { id: 'hb-9', title: 'Sleep on schedule', category: 'recovery', isActive: true, createdAt: today },
    { id: 'hb-10', title: 'Record morning weight', category: 'tracking', isActive: true, createdAt: today },
  ];

  const habitLogs: HabitLog[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = addDays(today, -i);
    habits.forEach((h, idx) => {
      const done = i === 0 ? idx < 5 || idx === 6 || idx === 9 : !(i % 4 === 2 && idx === 8);
      if (done) {
        habitLogs.push({ id: `hl-${d}-${h.id}`, date: d, habitId: h.id, completed: true });
      }
    });
  }

  // Initial Weekly Meal Plans (next 3 days)
  const mealPlans: MealPlanItem[] = [
    {
      id: 'mp-1',
      date: today,
      mealCategory: 'dinner',
      sourceType: 'food',
      sourceId: 'pr-paneer-tikka',
      title: 'Grilled paneer tikka',
      quantity: 160,
      unit: 'g',
      gramsEquivalent: 160,
      calories: 349,
      proteinG: 26.2,
      carbsG: 7.7,
      fatG: 23.7,
      fiberG: 1.4,
      eaten: false,
    },
    {
      id: 'mp-2',
      date: addDays(today, 1),
      mealCategory: 'breakfast',
      sourceType: 'food',
      sourceId: 'bf-oats-plain',
      title: 'Plain oats (dry)',
      quantity: 60,
      unit: 'g',
      gramsEquivalent: 60,
      calories: 233,
      proteinG: 10.1,
      carbsG: 39.8,
      fatG: 4.1,
      fiberG: 6.4,
      eaten: false,
    },
    {
      id: 'mp-3',
      date: addDays(today, 1),
      mealCategory: 'lunch',
      sourceType: 'food',
      sourceId: 'pr-chicken-breast-raw',
      title: 'Chicken breast (skinless, raw)',
      quantity: 250,
      unit: 'g',
      gramsEquivalent: 250,
      calories: 300,
      proteinG: 56.3,
      carbsG: 0,
      fatG: 6.5,
      fiberG: 0,
      eaten: false,
    },
    {
      id: 'mp-4',
      date: addDays(today, 2),
      mealCategory: 'lunch',
      sourceType: 'food',
      sourceId: 'pr-chicken-breast-raw',
      title: 'Chicken breast (skinless, raw)',
      quantity: 250,
      unit: 'g',
      gramsEquivalent: 250,
      calories: 300,
      proteinG: 56.3,
      carbsG: 0,
      fatG: 6.5,
      fiberG: 0,
      eaten: false,
    },
  ];

  return {
    version: 1,
    profile,
    goals,
    customFoods: [],
    favoriteFoodIds: [
      'bf-oats-plain',
      'fr-pomegranate',
      'fr-banana-red',
      'pr-chicken-breast-airfried',
      'pr-egg-whole-boiled',
      'pr-egg-white',
      'cb-rice-white-cooked',
      'dy-curd-lowfat',
      'dr-black-coffee',
    ],
    foodLogs,
    recipes,
    mealTemplates,
    waterLogs,
    weightLogs,
    measurements,
    progressPhotos: [],
    workouts,
    workoutTemplates: DEFAULT_WORKOUT_TEMPLATES,
    sleepLogs,
    stepLogs,
    habits,
    habitLogs,
    mealPlans,
    groceryItems: [],
    settings: {
      theme: 'light',
      compactMode: false,
      timeFormat: '12h',
      dateFormat: 'MMM DD, YYYY',
      sidebarCollapsed: false,
      widgets: {
        calories: true,
        macros: true,
        water: true,
        weight: true,
        meals: true,
        habits: true,
        workout: true,
        steps: true,
        sleep: true,
        weeklyAverage: true,
        streak: true,
      },
      notifications: {
        breakfast: { enabled: true, time: '08:30' },
        lunch: { enabled: true, time: '13:30' },
        dinner: { enabled: true, time: '20:30' },
        water: { enabled: true, intervalHours: 2 },
        workout: { enabled: true, time: '17:00' },
        sleep: { enabled: true, time: '22:45' },
        weight: { enabled: true, time: '07:15' },
        weeklyReview: { enabled: true, time: '10:00' },
        quietStart: '23:00',
        quietEnd: '06:30',
      },
    },
    meta: {
      lastUpdated: new Date().toISOString(),
      isSampleDataPresent: true,
    },
  };
}
