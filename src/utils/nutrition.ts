import type {
  FoodItem,
  FoodLogEntry,
  GroceryItem,
  MealPlanItem,
  PrepMethod,
  RecipeIngredient,
  ServingUnit,
  UserProfile,
  WeightLog,
  WorkoutLog,
} from '../types/fittrack';

export const ROUND_1 = (n: number): number => Math.round(n * 10) / 10;
export const ROUND_0 = (n: number): number => Math.round(n);

export interface MacroBreakdown {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
}

/**
 * Preparation yield & fat absorption multipliers for Raw vs Cooked calculations.
 * Based on approximate USDA/IFCT cooking yield tables.
 */
export const PREP_METHOD_PROFILES: Record<
  PrepMethod,
  { label: string; yieldFactor: number; addedFatPer100g: number; note: string }
> = {
  raw: {
    label: 'Raw',
    yieldFactor: 1.0,
    addedFatPer100g: 0,
    note: 'Uncooked base weight as listed.',
  },
  boiled: {
    label: 'Boiled',
    yieldFactor: 0.78,
    addedFatPer100g: 0,
    note: 'Water retention/loss without added oil.',
  },
  steamed: {
    label: 'Steamed',
    yieldFactor: 0.85,
    addedFatPer100g: 0,
    note: 'Retains most micronutrients; no added fat.',
  },
  grilled: {
    label: 'Grilled',
    yieldFactor: 0.72,
    addedFatPer100g: 1.0,
    note: 'Moisture loss concentrates protein per 100g cooked.',
  },
  air_fried: {
    label: 'Air-fried',
    yieldFactor: 0.74,
    addedFatPer100g: 1.2,
    note: 'Minimal oil spray; concentrates protein ~1.35×.',
  },
  pan_fried: {
    label: 'Pan-fried',
    yieldFactor: 0.75,
    addedFatPer100g: 4.5,
    note: 'Includes modest surface cooking oil absorption.',
  },
  deep_fried: {
    label: 'Deep-fried',
    yieldFactor: 0.72,
    addedFatPer100g: 12.0,
    note: 'Substantial oil absorption; prefer weighing oil separately.',
  },
  baked: {
    label: 'Baked',
    yieldFactor: 0.78,
    addedFatPer100g: 0.8,
    note: 'Dry heat concentration without deep oil immersion.',
  },
};

/**
 * Convert user-entered quantity and unit to grams equivalent.
 */
export function convertQuantityToGrams(
  quantity: number,
  unit: ServingUnit,
  gramsPerUnit: number
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  if (unit === 'g' || unit === 'ml') return quantity;
  const factor = Number.isFinite(gramsPerUnit) && gramsPerUnit > 0 ? gramsPerUnit : 100;
  return quantity * factor;
}

/**
 * Calculate nutrients using: Nutrient = (per100g * grams / 100)
 * Plus optional cooking oil (ml; ~0.92g fat/ml ≈ 8.28 kcal/ml) and extras.
 */
export function calculateFoodNutrition(
  food: Pick<
    FoodItem,
    | 'caloriesPer100g'
    | 'proteinPer100g'
    | 'carbsPer100g'
    | 'fatPer100g'
    | 'fiberPer100g'
    | 'sugarPer100g'
    | 'sodiumMgPer100g'
  >,
  gramsEquivalent: number,
  cookingOilMl = 0
): MacroBreakdown {
  const safeGrams = Math.max(0, Number.isFinite(gramsEquivalent) ? gramsEquivalent : 0);
  const safeOil = Math.max(0, Number.isFinite(cookingOilMl) ? cookingOilMl : 0);
  const factor = safeGrams / 100;

  // Cooking oil: ~0.91g density per ml, 9 kcal per g fat -> 8.19 kcal/ml
  const oilFatG = safeOil * 0.91;
  const oilKcal = oilFatG * 9;

  return {
    calories: ROUND_0(food.caloriesPer100g * factor + oilKcal),
    proteinG: ROUND_1(food.proteinPer100g * factor),
    carbsG: ROUND_1(food.carbsPer100g * factor),
    fatG: ROUND_1(food.fatPer100g * factor + oilFatG),
    fiberG: ROUND_1(food.fiberPer100g * factor),
    sugarG: ROUND_1(food.sugarPer100g * factor),
    sodiumMg: ROUND_0(food.sodiumMgPer100g * factor),
  };
}

/**
 * Raw-to-cooked or cooked-to-raw nutrient conversion helper.
 * When converting a RAW food record to COOKED weight, we estimate the raw equivalent weight
 * (cookedWeight / yieldFactor) so protein isn't falsely treated as 1:1.
 */
export function calculateRawCookedAdjusted(
  food: Pick<
    FoodItem,
    | 'caloriesPer100g'
    | 'proteinPer100g'
    | 'carbsPer100g'
    | 'fatPer100g'
    | 'fiberPer100g'
    | 'sugarPer100g'
    | 'sodiumMgPer100g'
    | 'rawOrCooked'
  >,
  enteredWeightG: number,
  weightBasis: 'raw' | 'cooked',
  prepMethod: PrepMethod,
  ediblePortionPct = 100
): { effectiveRawGrams: number; estimatedCookedGrams: number; nutrition: MacroBreakdown } {
  const safeWeight = Math.max(0, Number.isFinite(enteredWeightG) ? enteredWeightG : 0);
  const edibleFactor = Math.min(100, Math.max(10, ediblePortionPct)) / 100;
  const profile = PREP_METHOD_PROFILES[prepMethod] ?? PREP_METHOD_PROFILES.raw;

  const edibleWeight = safeWeight * edibleFactor;

  let baseGramsForRecord = edibleWeight;
  let effectiveRawGrams = edibleWeight;
  let estimatedCookedGrams = edibleWeight;

  if (food.rawOrCooked === 'raw') {
    if (weightBasis === 'raw') {
      effectiveRawGrams = edibleWeight;
      estimatedCookedGrams = edibleWeight * profile.yieldFactor;
      baseGramsForRecord = effectiveRawGrams;
    } else {
      estimatedCookedGrams = edibleWeight;
      effectiveRawGrams = profile.yieldFactor > 0 ? edibleWeight / profile.yieldFactor : edibleWeight;
      baseGramsForRecord = effectiveRawGrams;
    }
  } else if (food.rawOrCooked === 'cooked') {
    if (weightBasis === 'cooked') {
      estimatedCookedGrams = edibleWeight;
      effectiveRawGrams = profile.yieldFactor > 0 ? edibleWeight / profile.yieldFactor : edibleWeight;
      baseGramsForRecord = estimatedCookedGrams;
    } else {
      effectiveRawGrams = edibleWeight;
      estimatedCookedGrams = edibleWeight * profile.yieldFactor;
      baseGramsForRecord = estimatedCookedGrams;
    }
  }

  const base = calculateFoodNutrition(food, baseGramsForRecord, 0);
  const addedFatG =
    prepMethod === 'raw' ? 0 : (estimatedCookedGrams / 100) * profile.addedFatPer100g;

  return {
    effectiveRawGrams: ROUND_1(effectiveRawGrams),
    estimatedCookedGrams: ROUND_1(estimatedCookedGrams),
    nutrition: {
      calories: ROUND_0(base.calories + addedFatG * 9),
      proteinG: base.proteinG,
      carbsG: base.carbsG,
      fatG: ROUND_1(base.fatG + addedFatG),
      fiberG: base.fiberG,
      sugarG: base.sugarG,
      sodiumMg: base.sodiumMg,
    },
  };
}

/**
 * Aggregate recipe totals, per-serving, and per-100g nutrition.
 */
export function calculateRecipeNutrition(
  ingredients: RecipeIngredient[],
  cookedWeightG: number,
  servings: number
): {
  total: MacroBreakdown;
  perServing: MacroBreakdown;
  per100g: MacroBreakdown;
} {
  const total = ingredients.reduce<MacroBreakdown>(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      proteinG: acc.proteinG + item.proteinG,
      carbsG: acc.carbsG + item.carbsG,
      fatG: acc.fatG + item.fatG,
      fiberG: acc.fiberG + item.fiberG,
      sugarG: acc.sugarG + item.sugarG,
      sodiumMg: acc.sodiumMg + item.sodiumMg,
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, sugarG: 0, sodiumMg: 0 }
  );

  const safeServings = Math.max(1, Number.isFinite(servings) ? servings : 1);
  const rawTotalWeight = ingredients.reduce((s, i) => s + Math.max(0, i.grams), 0);
  const safeCooked = cookedWeightG > 0 ? cookedWeightG : rawTotalWeight || 100;

  const scale = (divisor: number): MacroBreakdown => ({
    calories: ROUND_0(total.calories / divisor),
    proteinG: ROUND_1(total.proteinG / divisor),
    carbsG: ROUND_1(total.carbsG / divisor),
    fatG: ROUND_1(total.fatG / divisor),
    fiberG: ROUND_1(total.fiberG / divisor),
    sugarG: ROUND_1(total.sugarG / divisor),
    sodiumMg: ROUND_0(total.sodiumMg / divisor),
  });

  return {
    total: {
      calories: ROUND_0(total.calories),
      proteinG: ROUND_1(total.proteinG),
      carbsG: ROUND_1(total.carbsG),
      fatG: ROUND_1(total.fatG),
      fiberG: ROUND_1(total.fiberG),
      sugarG: ROUND_1(total.sugarG),
      sodiumMg: ROUND_0(total.sodiumMg),
    },
    perServing: scale(safeServings),
    per100g: scale(safeCooked / 100),
  };
}

export function sumFoodLogs(logs: FoodLogEntry[]): MacroBreakdown {
  const sums = logs.reduce(
    (acc, log) => ({
      calories: acc.calories + (log.calories || 0),
      proteinG: acc.proteinG + (log.proteinG || 0),
      carbsG: acc.carbsG + (log.carbsG || 0),
      fatG: acc.fatG + (log.fatG || 0),
      fiberG: acc.fiberG + (log.fiberG || 0),
      sugarG: acc.sugarG + (log.sugarG || 0),
      sodiumMg: acc.sodiumMg + (log.sodiumMg || 0),
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, sugarG: 0, sodiumMg: 0 }
  );
  return {
    calories: ROUND_0(sums.calories),
    proteinG: ROUND_1(sums.proteinG),
    carbsG: ROUND_1(sums.carbsG),
    fatG: ROUND_1(sums.fatG),
    fiberG: ROUND_1(sums.fiberG),
    sugarG: ROUND_1(sums.sugarG),
    sodiumMg: ROUND_0(sums.sodiumMg),
  };
}

/**
 * Mifflin–St Jeor BMR & conservative TDEE / deficit calculator.
 * Avoids double-counting exercise calories by combining structured activity cleanly.
 */
export interface CalorieCalculationResult {
  bmr: number;
  activityMultiplier: number;
  tdee: number;
  maintenanceCalories: number;
  recommendedDeficit: number;
  targetCalories: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  fiberG: number;
  waterMl: number;
  safetyNote: string;
}

export function calculateMifflinTargets(params: {
  age: number;
  gender: 'male' | 'female';
  heightCm: number;
  weightKg: number;
  outsideGymActivity: UserProfile['outsideGymActivity'];
  workoutDaysPerWeek: number;
  weeklyLossRateKg: number;
  goalWeightKg?: number;
}): CalorieCalculationResult {
  const age = Math.max(15, Math.min(100, params.age || 20));
  const height = Math.max(120, Math.min(240, params.heightCm || 175));
  const weight = Math.max(35, Math.min(300, params.weightKg || 75));

  const genderOffset = params.gender === 'male' ? 5 : -161;
  const bmr = 10 * weight + 6.25 * height - 5 * age + genderOffset;

  const baseMultiplierMap: Record<UserProfile['outsideGymActivity'], number> = {
    sedentary: 1.2,
    lightly_active: 1.32,
    moderately_active: 1.45,
    very_active: 1.6,
  };
  // Add conservative structured training bump (avoids double-counting)
  const trainingDays = Math.max(0, Math.min(7, params.workoutDaysPerWeek || 0));
  const trainingBump = Math.min(0.28, trainingDays * 0.04);
  const activityMultiplier = ROUND_1((baseMultiplierMap[params.outsideGymActivity] + trainingBump) * 10) / 10;

  const tdee = bmr * activityMultiplier;
  // Cap sustainable rate between 0 and 1.0 kg/week (~7700 kcal per kg body fat)
  const safeRate = Math.max(0, Math.min(1.0, params.weeklyLossRateKg ?? 0.6));
  const rawDeficit = (safeRate * 7700) / 7;
  // Guard against extreme deficits (> 25% of TDEE or > 850 kcal)
  const maxSafeDeficit = Math.min(850, tdee * 0.25);
  const recommendedDeficit = ROUND_0(Math.min(rawDeficit, maxSafeDeficit));

  const minFloor = params.gender === 'male' ? 1600 : 1300;
  const targetCalories = Math.max(minFloor, ROUND_0(tdee - recommendedDeficit));

  // Protein anchored toward lean goal mass so heavy beginners aren't forced into 300g protein
  const referenceLeanWeight = params.goalWeightKg
    ? Math.min(weight, Math.max(params.goalWeightKg, weight * 0.72))
    : Math.min(weight, 100);
  const proteinG = ROUND_0(Math.max(120, Math.min(220, referenceLeanWeight * 1.8)));
  const fatCalories = targetCalories * 0.26;
  const fatG = ROUND_0(Math.max(50, fatCalories / 9));
  const remainingCarbsKcal = Math.max(0, targetCalories - proteinG * 4 - fatG * 9);
  const carbsG = ROUND_0(remainingCarbsKcal / 4);
  const fiberG = ROUND_0(Math.max(25, Math.min(45, (targetCalories / 1000) * 14)));
  // Reasonable, non-excessive hydration baseline
  const waterMl = Math.min(4500, Math.max(2500, ROUND_0((weight * 30) / 100) * 100));

  const safetyNote =
    recommendedDeficit < rawDeficit - 20
      ? `Deficit capped conservatively at ${recommendedDeficit} kcal/day for muscle preservation and adherence.`
      : 'Calculations are estimates based on Mifflin–St Jeor. Adjust using 2–3 week average weight trends.';

  return {
    bmr: ROUND_0(bmr),
    activityMultiplier,
    tdee: ROUND_0(tdee),
    maintenanceCalories: ROUND_0(tdee),
    recommendedDeficit,
    targetCalories,
    proteinG,
    fatG,
    carbsG,
    fiberG,
    waterMl,
    safetyNote,
  };
}

export function calculateBMI(weightKg: number, heightCm: number): { value: number; category: string } {
  if (!weightKg || !heightCm || heightCm <= 0) return { value: 0, category: 'Unknown' };
  const hM = heightCm / 100;
  const value = ROUND_1(weightKg / (hM * hM));
  if (value < 18.5) return { value, category: 'Underweight' };
  if (value < 25) return { value, category: 'Normal range' };
  if (value < 30) return { value, category: 'Overweight' };
  if (value < 35) return { value, category: 'Class I' };
  if (value < 40) return { value, category: 'Class II' };
  return { value, category: 'Class III' };
}

export interface WeightStats {
  starting: number;
  current: number;
  target: number;
  lowest: number;
  totalLost: number;
  pctLost: number;
  goalProgressPct: number;
  weeklyAvg: number;
  prevWeeklyAvg: number;
  weeklyChange: number;
  estimatedWeeksToGoal: number | null;
}

export function computeWeightStats(
  logs: WeightLog[],
  startingWeightKg: number,
  targetWeightKg: number
): WeightStats {
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  const current = sorted.length > 0 ? sorted[sorted.length - 1].weightKg : startingWeightKg;
  const lowest =
    sorted.length > 0 ? Math.min(...sorted.map((l) => l.weightKg)) : startingWeightKg;
  const start = sorted.length > 0 ? Math.max(startingWeightKg, sorted[0].weightKg) : startingWeightKg;

  const totalLost = ROUND_1(start - current);
  const pctLost = start > 0 ? ROUND_1((totalLost / start) * 100) : 0;
  const totalToLose = Math.max(0.1, start - targetWeightKg);
  const goalProgressPct = Math.min(100, Math.max(0, ROUND_1((totalLost / totalToLose) * 100)));

  const last7 = sorted.slice(-7);
  const prev7 = sorted.slice(-14, -7);
  const avg = (arr: WeightLog[]) =>
    arr.length ? arr.reduce((s, x) => s + x.weightKg, 0) / arr.length : current;

  const weeklyAvg = ROUND_1(avg(last7));
  const prevWeeklyAvg = prev7.length ? ROUND_1(avg(prev7)) : weeklyAvg;
  const weeklyChange = ROUND_1(weeklyAvg - prevWeeklyAvg);

  const remaining = Math.max(0, current - targetWeightKg);
  let estimatedWeeksToGoal: number | null = null;
  if (remaining <= 0) {
    estimatedWeeksToGoal = 0;
  } else if (weeklyChange < -0.1) {
    estimatedWeeksToGoal = Math.ceil(remaining / Math.abs(weeklyChange));
  } else {
    estimatedWeeksToGoal = Math.ceil(remaining / 0.6); // fallback sustainable 0.6 kg/wk estimate
  }

  return {
    starting: ROUND_1(start),
    current: ROUND_1(current),
    target: ROUND_1(targetWeightKg),
    lowest: ROUND_1(lowest),
    totalLost,
    pctLost,
    goalProgressPct,
    weeklyAvg,
    prevWeeklyAvg,
    weeklyChange,
    estimatedWeeksToGoal,
  };
}

export function calculateWorkoutVolume(workout: WorkoutLog): number {
  return workout.exercises.reduce((total, ex) => {
    const exVol = ex.sets
      .filter((s) => s.completed)
      .reduce((sum, s) => sum + s.reps * s.weightKg, 0);
    return total + exVol;
  }, 0);
}

export function detectPersonalRecords(workouts: WorkoutLog[]): Record<string, { weightKg: number; reps: number; date: string; volume: number }> {
  const prs: Record<string, { weightKg: number; reps: number; date: string; volume: number }> = {};
  for (const w of workouts) {
    if (w.isRestDay) continue;
    for (const ex of w.exercises) {
      const key = ex.name.trim().toLowerCase();
      for (const s of ex.sets) {
        if (!s.completed || s.weightKg <= 0 || s.reps <= 0) continue;
        const vol = s.weightKg * s.reps;
        const prev = prs[key];
        if (!prev || s.weightKg > prev.weightKg || (s.weightKg === prev.weightKg && s.reps > prev.reps)) {
          prs[key] = { weightKg: s.weightKg, reps: s.reps, date: w.date, volume: vol };
        }
      }
    }
  }
  return prs;
}

export function classifyGroceryGroup(name: string): GroceryItem['group'] {
  const n = name.toLowerCase();
  if (/banana|apple|pomegranate|orange|papaya|watermelon|grape|guava|mango|pineapple|kiwi|date|raisin/.test(n))
    return 'Fruits';
  if (/cucumber|carrot|bean|broccoli|cabbage|spinach|tomato|onion|beetroot|cauliflower|veg|pepper|potato|palak|methi|okra|bhindi/.test(n))
    return 'Vegetables';
  if (/chicken|fish|prawn|mutton|salmon|tuna|turkey|meat/.test(n)) return 'Meat';
  if (/egg/.test(n)) return 'Eggs';
  if (/milk|curd|yogurt|buttermilk|cheese|butter|paneer|ghee|whey/.test(n)) return 'Dairy';
  if (/oat|rice|chapati|roti|bread|millet|ragi|dosa|idli|upma|pongal|besan|wheat|poha|corn|soy|dal|lentil|chickpea|gram|rajma/.test(n))
    return 'Grains';
  if (/masala|spice|turmeric|chili|pepper|salt|jeera|cumin|garam|oil/.test(n)) return 'Spices';
  if (/water|coffee|tea|electrolyte|coconut|juice|lemon/.test(n)) return 'Beverages';
  return 'Other';
}

export function consolidateGroceryList(plans: MealPlanItem[], existingCustom: GroceryItem[] = []): GroceryItem[] {
  const map = new Map<string, GroceryItem>();
  for (const p of plans) {
    if (p.eaten) continue;
    const key = `${p.title.trim().toLowerCase()}|${p.unit}`;
    const existing = map.get(key);
    if (existing) {
      existing.quantity = ROUND_1(existing.quantity + p.quantity);
    } else {
      map.set(key, {
        id: `g-${key.replace(/[^a-z0-9]/g, '-')}`,
        name: p.title,
        group: classifyGroceryGroup(p.title),
        quantity: ROUND_1(p.quantity),
        unit: p.unit,
        purchased: false,
      });
    }
  }
  const combined = Array.from(map.values());
  for (const custom of existingCustom) {
    if (custom.isCustom) combined.push(custom);
  }
  return combined.sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
}

export function validateFoodQuantity(qty: number): string | null {
  if (!Number.isFinite(qty) || qty <= 0) return 'Quantity must be greater than zero.';
  if (qty > 10000) return 'Quantity seems unusually large (max 10,000).';
  return null;
}

export function estimateCardioCalories(
  type: string,
  durationMin: number,
  weightKg: number,
  intensity: 'low' | 'moderate' | 'vigorous'
): number {
  if (durationMin <= 0 || weightKg <= 0) return 0;
  const baseMet: Record<string, number> = {
    Walking: 3.3,
    Treadmill: 5.5,
    'Stationary cycling': 5.8,
    Elliptical: 5.0,
    Running: 8.5,
    'Stair climber': 7.5,
    'Rowing machine': 6.8,
  };
  const mult = intensity === 'low' ? 0.8 : intensity === 'vigorous' ? 1.25 : 1.0;
  const met = (baseMet[type] ?? 5.0) * mult;
  // Standard kcal/min = MET * 3.5 * weightKg / 200
  return ROUND_0(((met * 3.5 * weightKg) / 200) * durationMin);
}
