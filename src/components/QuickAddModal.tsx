import React, { useMemo, useState } from 'react';
import { Droplets, Scale, Utensils, X } from 'lucide-react';
import type {
  BeverageType,
  FoodItem,
  FoodLogEntry,
  MealCategory,
  PrepMethod,
  ServingUnit,
} from '../types/fittrack';
import {
  calculateFoodNutrition,
  convertQuantityToGrams,
  PREP_METHOD_PROFILES,
  validateFoodQuantity,
} from '../utils/nutrition';

interface QuickAddModalProps {
  open: boolean;
  initialTab?: 'food' | 'water' | 'weight';
  selectedDate: string;
  currentTime: string;
  allFoods: FoodItem[];
  onClose: () => void;
  onAddFood: (entry: FoodLogEntry) => void;
  onAddWater: (amountMl: number, beverageType: BeverageType, label?: string, calories?: number) => void;
  onAddWeight: (weightKg: number, notes?: string) => void;
}

const MEAL_LABELS: Array<{ value: MealCategory; label: string }> = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'evening_snack', label: 'Evening snack' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'pre_workout', label: 'Pre-workout' },
  { value: 'post_workout', label: 'Post-workout' },
];

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  open,
  initialTab = 'food',
  selectedDate,
  currentTime,
  allFoods,
  onClose,
  onAddFood,
  onAddWater,
  onAddWeight,
}) => {
  const [tab, setTab] = useState<'food' | 'water' | 'weight'>(initialTab);
  const [query, setQuery] = useState('');
  const [selectedFoodId, setSelectedFoodId] = useState<string>(allFoods[0]?.id ?? '');
  const [quantity, setQuantity] = useState('100');
  const [unit, setUnit] = useState<ServingUnit>('g');
  const [mealCategory, setMealCategory] = useState<MealCategory>('lunch');
  const [prepMethod, setPrepMethod] = useState<PrepMethod>('raw');
  const [oilMl, setOilMl] = useState('0');
  const [error, setError] = useState('');

  // Water state
  const [waterAmount, setWaterAmount] = useState('500');
  const [beverageType, setBeverageType] = useState<BeverageType>('water');
  const [waterNote, setWaterNote] = useState('');

  // Weight state
  const [weightVal, setWeightVal] = useState('');
  const [weightNote, setWeightNote] = useState('');

  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
      setError('');
    }
  }, [open, initialTab]);

  const filteredFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allFoods.slice(0, 24);
    return allFoods.filter((f) => f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)).slice(0, 30);
  }, [allFoods, query]);

  const selectedFood = allFoods.find((f) => f.id === selectedFoodId) ?? filteredFoods[0];

  const liveCalc = useMemo(() => {
    if (!selectedFood) return null;
    const qty = Number(quantity);
    const oil = Math.max(0, Number(oilMl) || 0);
    const grams = convertQuantityToGrams(qty, unit, selectedFood.gramsPerUnit);
    return {
      grams,
      ...calculateFoodNutrition(selectedFood, grams, oil),
    };
  }, [selectedFood, quantity, unit, oilMl]);

  if (!open) return null;

  const handleFoodSelect = (f: FoodItem) => {
    setSelectedFoodId(f.id);
    setQuantity(String(f.defaultServingSize));
    setUnit(f.servingUnit);
    setPrepMethod(f.prepMethod ?? 'raw');
    setError('');
  };

  const handleSubmitFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFood || !liveCalc) return;
    const qty = Number(quantity);
    const validationErr = validateFoodQuantity(qty);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    const entry: FoodLogEntry = {
      id: `fl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      time: currentTime,
      mealCategory,
      foodId: selectedFood.id,
      foodName: selectedFood.name,
      category: selectedFood.category,
      dietType: selectedFood.dietType,
      imageUrl: selectedFood.imageUrl,
      quantity: qty,
      unit,
      gramsEquivalent: Math.round(liveCalc.grams * 10) / 10,
      prepMethod,
      rawOrCooked: selectedFood.rawOrCooked,
      calories: liveCalc.calories,
      proteinG: liveCalc.proteinG,
      carbsG: liveCalc.carbsG,
      fatG: liveCalc.fatG,
      fiberG: liveCalc.fiberG,
      sugarG: liveCalc.sugarG,
      sodiumMg: liveCalc.sodiumMg,
      cookingOilMl: Math.max(0, Number(oilMl) || 0),
      createdAt: new Date().toISOString(),
    };
    onAddFood(entry);
    onClose();
  };

  const handleSubmitWater = (e: React.FormEvent) => {
    e.preventDefault();
    const ml = Number(waterAmount);
    if (!Number.isFinite(ml) || ml <= 0 || ml > 5000) {
      setError('Enter water amount between 1 and 5,000 ml.');
      return;
    }
    const bevCal = beverageType === 'electrolyte' ? Math.round((ml / 250) * 10) : beverageType === 'other' ? Math.round((ml / 250) * 60) : 0;
    onAddWater(ml, beverageType, waterNote.trim() || undefined, bevCal);
    setWaterNote('');
    onClose();
  };

  const handleSubmitWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const kg = Number(weightVal);
    if (!Number.isFinite(kg) || kg < 25 || kg > 350) {
      setError('Enter a valid weight between 25 and 350 kg.');
      return;
    }
    onAddWeight(Math.round(kg * 10) / 10, weightNote.trim() || undefined);
    setWeightVal('');
    setWeightNote('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#293548]">
          <h2 id="quick-add-title" className="text-base font-semibold text-[#172033] dark:text-[#F8FAFC]">
            Quick Add
          </h2>
          <button
            type="button"
            aria-label="Close Quick Add"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1120]">
            {(
              [
                { id: 'food', label: 'Food', icon: Utensils },
                { id: 'water', label: 'Water', icon: Droplets },
                { id: 'weight', label: 'Weight', icon: Scale },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    setError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors ${
                    tab === t.id
                      ? 'bg-white dark:bg-[#151E2E] text-[#172033] dark:text-[#F8FAFC] shadow-sm'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 overflow-y-auto">
          {error && (
            <div className="mb-3 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900">
              {error}
            </div>
          )}

          {tab === 'food' && (
            <form onSubmit={handleSubmitFood} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                  Search Food
                </label>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Type e.g. chicken, oats, egg, rice, dosa…"
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]/30"
                />
                <div className="mt-2 max-h-32 overflow-y-auto border border-[#E2E8F0] dark:border-[#293548] rounded-lg divide-y divide-[#E2E8F0] dark:divide-[#293548]">
                  {filteredFoods.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => handleFoodSelect(f)}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                        selectedFood?.id === f.id ? 'bg-emerald-50/70 dark:bg-emerald-500/10 text-[#16A34A] dark:text-[#22C55E] font-medium' : ''
                      }`}
                    >
                      <span className="truncate pr-2">{f.name}</span>
                      <span className="font-mono-num text-[#64748B] dark:text-[#94A3B8] shrink-0">
                        {f.caloriesPer100g} kcal/100g
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                    Quantity
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                    Unit
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as ServingUnit)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
                  >
                    <option value="g">g</option>
                    <option value="ml">ml</option>
                    <option value="piece">piece</option>
                    <option value="cup">cup</option>
                    <option value="tbsp">tbsp</option>
                    <option value="scoop">scoop</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                    Oil (ml)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={oilMl}
                    onChange={(e) => setOilMl(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                    Meal
                  </label>
                  <select
                    value={mealCategory}
                    onChange={(e) => setMealCategory(e.target.value as MealCategory)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
                  >
                    {MEAL_LABELS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                    Preparation
                  </label>
                  <select
                    value={prepMethod}
                    onChange={(e) => setPrepMethod(e.target.value as PrepMethod)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
                  >
                    {Object.entries(PREP_METHOD_PROFILES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {liveCalc && selectedFood && (
                <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1120] flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium text-[#172033] dark:text-[#F8FAFC] truncate max-w-[180px]">
                      {selectedFood.name}
                    </div>
                    <div className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                      ≈ {Math.round(liveCalc.grams)} g equivalent
                    </div>
                  </div>
                  <div className="text-right font-mono-num">
                    <div className="text-sm font-semibold text-[#16A34A] dark:text-[#22C55E]">
                      {liveCalc.calories} kcal
                    </div>
                    <div className="text-[#64748B] dark:text-[#94A3B8]">
                      P {liveCalc.proteinG} · C {liveCalc.carbsG} · F {liveCalc.fatG}
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-sm font-semibold hover:bg-[#15803D] transition-colors"
              >
                Add to Food Log
              </button>
            </form>
          )}

          {tab === 'water' && (
            <form onSubmit={handleSubmitWater} className="space-y-4">
              <div className="grid grid-cols-4 gap-2">
                {[250, 500, 750, 1000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setWaterAmount(String(amt))}
                    className={`py-2 rounded-lg text-xs font-medium font-mono-num border transition-colors ${
                      waterAmount === String(amt)
                        ? 'border-[#0EA5E9] bg-sky-50 dark:bg-sky-500/15 text-[#0EA5E9] dark:text-[#38BDF8]'
                        : 'border-[#E2E8F0] dark:border-[#293548] hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    +{amt >= 1000 ? `${amt / 1000} L` : `${amt} ml`}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                    Amount (ml)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={waterAmount}
                    onChange={(e) => setWaterAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                    Beverage
                  </label>
                  <select
                    value={beverageType}
                    onChange={(e) => setBeverageType(e.target.value as BeverageType)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
                  >
                    <option value="water">Water</option>
                    <option value="unsweetened">Unsweetened drink</option>
                    <option value="electrolyte">Electrolyte drink</option>
                    <option value="other">Other beverage</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                  Note (optional)
                </label>
                <input
                  type="text"
                  value={waterNote}
                  onChange={(e) => setWaterNote(e.target.value)}
                  placeholder="e.g. Post-cardio bottle"
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#0EA5E9] text-white text-sm font-semibold hover:bg-sky-600 transition-colors"
              >
                Log Hydration
              </button>
            </form>
          )}

          {tab === 'weight' && (
            <form onSubmit={handleSubmitWeight} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="25"
                  max="350"
                  placeholder="e.g. 139.6"
                  value={weightVal}
                  onChange={(e) => setWeightVal(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-base font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1">
                  Note (optional)
                </label>
                <input
                  type="text"
                  value={weightNote}
                  onChange={(e) => setWeightNote(e.target.value)}
                  placeholder="e.g. Morning fasted weigh-in"
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-sm font-semibold hover:bg-[#15803D] transition-colors"
              >
                Save Weight Entry
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
