export type MealCategory =
  | 'breakfast'
  | 'lunch'
  | 'evening_snack'
  | 'dinner'
  | 'pre_workout'
  | 'post_workout';

export type FoodCategory =
  | 'Breakfast'
  | 'Protein'
  | 'Rice & Carbs'
  | 'Fruits'
  | 'Vegetables'
  | 'Dairy'
  | 'Drinks'
  | 'Snacks & Extras'
  | 'Custom'
  | 'Recipes';

export type PrepMethod =
  | 'raw'
  | 'boiled'
  | 'steamed'
  | 'grilled'
  | 'air_fried'
  | 'deep_fried'
  | 'pan_fried'
  | 'baked';

export type DietType = 'veg' | 'non_veg' | 'egg';

export type ServingUnit = 'g' | 'ml' | 'piece' | 'cup' | 'tbsp' | 'scoop';

export type BeverageType = 'water' | 'unsweetened' | 'electrolyte' | 'other';

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Legs'
  | 'Core'
  | 'Full body';

export type CardioType =
  | 'Treadmill'
  | 'Stationary cycling'
  | 'Elliptical'
  | 'Walking'
  | 'Running'
  | 'Stair climber'
  | 'Rowing machine';

export type PageId =
  | 'dashboard'
  | 'food-log'
  | 'food-database'
  | 'meal-planner'
  | 'water'
  | 'workouts'
  | 'weight'
  | 'measurements'
  | 'habits'
  | 'recovery'
  | 'analytics'
  | 'assistant'
  | 'reports'
  | 'settings';

export interface UserProfile {
  name: string;
  age: number;
  gender: 'male' | 'female';
  heightCm: number;
  startingWeightKg: number;
  currentWeightKg: number;
  targetWeightKg: number;
  primaryGoal: string;
  secondaryGoal: string;
  workoutDaysPerWeek: number;
  weightTrainingMinutes: number;
  cardioMinutes: number;
  outsideGymActivity: 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active';
  weeklyLossRateKg: number;
  dietaryPreference: 'veg_and_non_veg' | 'vegetarian' | 'eggetarian';
  units: 'metric' | 'imperial';
  currency: string;
  timezone: string;
  avatarUrl: string;
}

export interface NutritionGoals {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  waterMl: number;
  steps: number;
  sleepHours: number;
}

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  imageUrl?: string;
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g: number;
  sugarPer100g: number;
  sodiumMgPer100g: number;
  defaultServingSize: number;
  servingUnit: ServingUnit;
  gramsPerUnit: number;
  rawOrCooked: 'raw' | 'cooked' | 'ready';
  prepMethod?: PrepMethod;
  dietType: DietType;
  dataSource: string;
  isFavorite?: boolean;
  isCustom?: boolean;
  isRecipe?: boolean;
  barcode?: string;
}

export interface ExtraIngredient {
  id: string;
  name: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

export interface FoodLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  mealCategory: MealCategory;
  foodId: string;
  foodName: string;
  category: FoodCategory;
  dietType: DietType;
  imageUrl?: string;
  quantity: number;
  unit: ServingUnit;
  gramsEquivalent: number;
  prepMethod: PrepMethod;
  rawOrCooked: 'raw' | 'cooked' | 'ready';
  // Snapshot nutrition values to preserve history even if food DB changes
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  cookingOilMl?: number;
  extras?: ExtraIngredient[];
  notes?: string;
  photoUrl?: string;
  createdAt: string;
}

export interface RecipeIngredient {
  foodId: string;
  foodName: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
}

export interface Recipe {
  id: string;
  name: string;
  description?: string;
  ingredients: RecipeIngredient[];
  cookedWeightG: number;
  servings: number;
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  totalFiberG: number;
  totalSugarG: number;
  totalSodiumMg: number;
  createdAt: string;
}

export interface MealTemplateItem {
  foodId: string;
  foodName: string;
  quantity: number;
  unit: ServingUnit;
  gramsEquivalent: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

export interface MealTemplate {
  id: string;
  name: string;
  mealCategory: MealCategory;
  items: MealTemplateItem[];
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  totalFiberG: number;
  createdAt: string;
}

export interface WaterLog {
  id: string;
  date: string;
  time: string;
  amountMl: number;
  beverageType: BeverageType;
  label?: string;
  calories: number;
  createdAt: string;
}

export interface WeightLog {
  id: string;
  date: string;
  time: string;
  weightKg: number;
  notes?: string;
  createdAt: string;
}

export interface BodyMeasurement {
  id: string;
  date: string;
  waistCm?: number;
  chestCm?: number;
  neckCm?: number;
  hipsCm?: number;
  leftArmCm?: number;
  rightArmCm?: number;
  leftThighCm?: number;
  rightThighCm?: number;
  leftCalfCm?: number;
  rightCalfCm?: number;
  notes?: string;
  createdAt: string;
}

export interface ProgressPhoto {
  id: string;
  date: string;
  angle: 'front' | 'side' | 'back';
  weightKg?: number;
  dataUrl: string;
  notes?: string;
  createdAt: string;
}

export interface WorkoutSet {
  id: string;
  reps: number;
  weightKg: number;
  completed: boolean;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  restSeconds: number;
  sets: WorkoutSet[];
  notes?: string;
}

export interface CardioEntry {
  id: string;
  type: CardioType;
  durationMin: number;
  distanceKm?: number;
  speedKmh?: number;
  inclinePct?: number;
  intensity: 'low' | 'moderate' | 'vigorous';
  estimatedCalories: number;
  notes?: string;
}

export interface WorkoutLog {
  id: string;
  date: string;
  title: string;
  isRestDay: boolean;
  durationMin: number;
  completed: boolean;
  exercises: WorkoutExercise[];
  cardio: CardioEntry[];
  notes?: string;
  createdAt: string;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  exercises: Array<{ name: string; muscleGroup: MuscleGroup; sets: number; reps: number; restSeconds: number }>;
  cardio?: Array<{ type: CardioType; durationMin: number; intensity: 'low' | 'moderate' | 'vigorous' }>;
}

export interface SleepLog {
  id: string;
  date: string;
  bedtime: string;
  wakeTime: string;
  durationHours: number;
  quality: number; // 1-5
  energyLevel: number; // 1-5
  muscleSoreness: number; // 1-5 (1=fresh, 5=very sore)
  stressLevel: number; // 1-5
  notes?: string;
  createdAt: string;
}

export interface StepLog {
  id: string;
  date: string;
  steps: number;
  source: 'manual' | 'imported';
  notes?: string;
  createdAt: string;
}

export interface Habit {
  id: string;
  title: string;
  category: 'nutrition' | 'hydration' | 'fitness' | 'recovery' | 'tracking';
  isActive: boolean;
  createdAt: string;
}

export interface HabitLog {
  id: string;
  date: string;
  habitId: string;
  completed: boolean;
}

export interface MealPlanItem {
  id: string;
  date: string; // YYYY-MM-DD
  mealCategory: MealCategory;
  sourceType: 'food' | 'recipe' | 'template';
  sourceId: string;
  title: string;
  quantity: number;
  unit: ServingUnit;
  gramsEquivalent: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  eaten: boolean;
}

export interface GroceryItem {
  id: string;
  name: string;
  group:
    | 'Fruits'
    | 'Vegetables'
    | 'Meat'
    | 'Eggs'
    | 'Dairy'
    | 'Grains'
    | 'Spices'
    | 'Beverages'
    | 'Other';
  quantity: number;
  unit: string;
  purchased: boolean;
  isCustom?: boolean;
}

export interface NotificationPrefs {
  breakfast: { enabled: boolean; time: string };
  lunch: { enabled: boolean; time: string };
  dinner: { enabled: boolean; time: string };
  water: { enabled: boolean; intervalHours: number };
  workout: { enabled: boolean; time: string };
  sleep: { enabled: boolean; time: string };
  weight: { enabled: boolean; time: string };
  weeklyReview: { enabled: boolean; time: string };
  quietStart: string;
  quietEnd: string;
}

export interface DashboardWidgetsConfig {
  calories: boolean;
  macros: boolean;
  water: boolean;
  weight: boolean;
  meals: boolean;
  habits: boolean;
  workout: boolean;
  steps: boolean;
  sleep: boolean;
  weeklyAverage: boolean;
  streak: boolean;
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  compactMode: boolean;
  timeFormat: '12h' | '24h';
  dateFormat: 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MMM DD, YYYY';
  sidebarCollapsed: boolean;
  widgets: DashboardWidgetsConfig;
  notifications: NotificationPrefs;
}

export interface FitTrackDB {
  version: number;
  profile: UserProfile;
  goals: NutritionGoals;
  customFoods: FoodItem[];
  favoriteFoodIds: string[];
  foodLogs: FoodLogEntry[];
  recipes: Recipe[];
  mealTemplates: MealTemplate[];
  waterLogs: WaterLog[];
  weightLogs: WeightLog[];
  measurements: BodyMeasurement[];
  progressPhotos: ProgressPhoto[];
  workouts: WorkoutLog[];
  workoutTemplates: WorkoutTemplate[];
  sleepLogs: SleepLog[];
  stepLogs: StepLog[];
  habits: Habit[];
  habitLogs: HabitLog[];
  mealPlans: MealPlanItem[];
  groceryItems: GroceryItem[];
  settings: AppSettings;
  meta: {
    lastUpdated: string;
    isSampleDataPresent: boolean;
  };
}
