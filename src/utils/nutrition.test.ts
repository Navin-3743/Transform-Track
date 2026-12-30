import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBMI,
  calculateFoodNutrition,
  calculateMifflinTargets,
  calculateRawCookedAdjusted,
  calculateRecipeNutrition,
  calculateWorkoutVolume,
  computeWeightStats,
  consolidateGroceryList,
  convertQuantityToGrams,
  detectPersonalRecords,
  estimateCardioCalories,
  validateFoodQuantity,
} from './nutrition';
import type { MealPlanItem, WeightLog, WorkoutLog } from '../types/fittrack';

test('food quantity scaling follows Nutrient = per100g * grams / 100', () => {
  const chickenCooked = {
    caloriesPer100g: 165,
    proteinPer100g: 31,
    carbsPer100g: 0,
    fatPer100g: 3.6,
    fiberPer100g: 0,
    sugarPer100g: 0,
    sodiumMgPer100g: 74,
  };
  const res = calculateFoodNutrition(chickenCooked, 200, 0);
  assert.equal(res.calories, 330);
  assert.equal(res.proteinG, 62);
  assert.equal(res.fatG, 7.2);
  assert.equal(res.sodiumMg, 148);
});

test('cooking oil adds accurate fat and calories', () => {
  const oats = {
    caloriesPer100g: 389,
    proteinPer100g: 16.9,
    carbsPer100g: 66.3,
    fatPer100g: 6.9,
    fiberPer100g: 10.6,
    sugarPer100g: 0,
    sodiumMgPer100g: 2,
  };
  const res = calculateFoodNutrition(oats, 50, 10);
  // 50g oats = 194.5 kcal + 10ml oil (~9.1g fat * 9 = 81.9 kcal) ≈ 276 kcal
  assert.equal(res.calories, 276);
  assert.equal(res.proteinG, 8.5);
  assert.ok(res.fatG > 12);
});

test('zero and negative quantities safely clamp to zero nutrients and fail validation', () => {
  const res = calculateFoodNutrition(
    {
      caloriesPer100g: 200,
      proteinPer100g: 20,
      carbsPer100g: 10,
      fatPer100g: 5,
      fiberPer100g: 2,
      sugarPer100g: 1,
      sodiumMgPer100g: 50,
    },
    -50
  );
  assert.equal(res.calories, 0);
  assert.equal(res.proteinG, 0);
  assert.ok(validateFoodQuantity(0) !== null);
  assert.ok(validateFoodQuantity(-10) !== null);
  assert.ok(validateFoodQuantity(50000) !== null);
  assert.equal(validateFoodQuantity(150), null);
});

test('piece unit conversion converts properly using gramsPerUnit', () => {
  assert.equal(convertQuantityToGrams(3, 'piece', 50), 150);
  assert.equal(convertQuantityToGrams(250, 'ml', 1), 250);
  assert.equal(convertQuantityToGrams(120, 'g', 1), 120);
});

test('raw vs cooked adjustment differentiates cooked chicken from raw weight', () => {
  const rawChicken = {
    caloriesPer100g: 120,
    proteinPer100g: 22.5,
    carbsPer100g: 0,
    fatPer100g: 2.6,
    fiberPer100g: 0,
    sugarPer100g: 0,
    sodiumMgPer100g: 45,
    rawOrCooked: 'raw' as const,
  };
  const asRaw = calculateRawCookedAdjusted(rawChicken, 100, 'raw', 'raw');
  const asCooked = calculateRawCookedAdjusted(rawChicken, 100, 'cooked', 'air_fried');
  assert.equal(asRaw.nutrition.proteinG, 22.5);
  assert.ok(asCooked.nutrition.proteinG > 28, '100g cooked chicken requires >100g raw weight');
  assert.ok(asCooked.effectiveRawGrams > 125);
});

test('recipe nutrition calculates total, per-serving, and per-100g accurately', () => {
  const result = calculateRecipeNutrition(
    [
      { foodId: '1', foodName: 'Chicken breast', grams: 300, calories: 360, proteinG: 67.5, carbsG: 0, fatG: 7.8, fiberG: 0, sugarG: 0, sodiumMg: 135 },
      { foodId: '2', foodName: 'Oil', grams: 5, calories: 41, proteinG: 0, carbsG: 0, fatG: 4.6, fiberG: 0, sugarG: 0, sodiumMg: 0 },
      { foodId: '3', foodName: 'Besan', grams: 10, calories: 39, proteinG: 2.2, carbsG: 5.8, fatG: 0.7, fiberG: 1.1, sugarG: 0.5, sodiumMg: 6 },
      { foodId: '4', foodName: 'Curd', grams: 20, calories: 12, proteinG: 0.7, carbsG: 0.9, fatG: 0.6, fiberG: 0, sugarG: 0.9, sodiumMg: 10 },
    ],
    240,
    2
  );
  assert.equal(result.total.calories, 452);
  assert.equal(result.perServing.calories, 226);
  assert.equal(result.perServing.proteinG, 35.2);
  assert.ok(result.per100g.calories > 180 && result.per100g.calories < 195);
});

test('Mifflin–St Jeor produces realistic sustainable targets for 20yo male, 184cm, 140kg', () => {
  const targets = calculateMifflinTargets({
    age: 20,
    gender: 'male',
    heightCm: 184,
    weightKg: 140,
    outsideGymActivity: 'sedentary',
    workoutDaysPerWeek: 6,
    weeklyLossRateKg: 0.75,
    goalWeightKg: 95,
  });
  // BMR = 10*140 + 6.25*184 - 5*20 + 5 = 1400 + 1150 - 100 + 5 = 2455
  assert.equal(targets.bmr, 2455);
  assert.ok(targets.targetCalories >= 2000 && targets.targetCalories <= 3100);
  assert.ok(targets.proteinG >= 140 && targets.proteinG <= 220);
  assert.ok(targets.recommendedDeficit <= 850);
});

test('BMI and weight progress statistics handle empty and populated arrays', () => {
  const bmi = calculateBMI(140, 184);
  assert.equal(bmi.value, 41.4);

  const emptyStats = computeWeightStats([], 140, 95);
  assert.equal(emptyStats.current, 140);
  assert.equal(emptyStats.totalLost, 0);

  const logs: WeightLog[] = [
    { id: '1', date: '2026-12-01', time: '07:00', weightKg: 140, createdAt: '' },
    { id: '2', date: '2026-12-08', time: '07:00', weightKg: 139.2, createdAt: '' },
    { id: '3', date: '2026-12-15', time: '07:00', weightKg: 138.4, createdAt: '' },
  ];
  const stats = computeWeightStats(logs, 140, 95);
  assert.equal(stats.totalLost, 1.6);
  assert.equal(stats.lowest, 138.4);
});

test('workout volume and PR detection count only completed sets', () => {
  const workouts: WorkoutLog[] = [
    {
      id: 'w1',
      date: '2026-12-20',
      title: 'Push',
      isRestDay: false,
      durationMin: 60,
      completed: true,
      cardio: [],
      createdAt: '',
      exercises: [
        {
          id: 'e1',
          name: 'Bench Press',
          muscleGroup: 'Chest',
          restSeconds: 90,
          sets: [
            { id: 's1', reps: 10, weightKg: 60, completed: true },
            { id: 's2', reps: 8, weightKg: 70, completed: true },
            { id: 's3', reps: 6, weightKg: 90, completed: false },
          ],
        },
      ],
    },
  ];
  assert.equal(calculateWorkoutVolume(workouts[0]), 1160);
  const prs = detectPersonalRecords(workouts);
  assert.equal(prs['bench press'].weightKg, 70);
  assert.equal(prs['bench press'].reps, 8);
});

test('grocery list consolidates duplicate uneaten planned meals', () => {
  const plans: MealPlanItem[] = [
    { id: '1', date: '2026-12-29', mealCategory: 'breakfast', sourceType: 'food', sourceId: 'f1', title: 'Plain oats', quantity: 60, unit: 'g', gramsEquivalent: 60, calories: 233, proteinG: 10, carbsG: 40, fatG: 4, fiberG: 6, eaten: false },
    { id: '2', date: '2026-12-30', mealCategory: 'breakfast', sourceType: 'food', sourceId: 'f1', title: 'Plain oats', quantity: 60, unit: 'g', gramsEquivalent: 60, calories: 233, proteinG: 10, carbsG: 40, fatG: 4, fiberG: 6, eaten: false },
    { id: '3', date: '2026-12-28', mealCategory: 'breakfast', sourceType: 'food', sourceId: 'f1', title: 'Plain oats', quantity: 60, unit: 'g', gramsEquivalent: 60, calories: 233, proteinG: 10, carbsG: 40, fatG: 4, fiberG: 6, eaten: true },
  ];
  const list = consolidateGroceryList(plans);
  assert.equal(list.length, 1);
  assert.equal(list[0].quantity, 120);
  assert.equal(list[0].group, 'Grains');
});

test('cardio calorie estimation scales with duration and intensity', () => {
  const mod = estimateCardioCalories('Treadmill', 30, 140, 'moderate');
  const vig = estimateCardioCalories('Treadmill', 30, 140, 'vigorous');
  assert.ok(vig > mod);
  assert.equal(estimateCardioCalories('Walking', 0, 140, 'moderate'), 0);
});
