import React, { useMemo, useState } from 'react';
import {
  Camera,
  Copy,
  Edit3,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  FitTrackDB,
  FoodItem,
  FoodLogEntry,
  MealCategory,
  MealTemplate,
  PrepMethod,
  ServingUnit,
} from '../types/fittrack';
import { addDays } from '../utils/date';
import {
  calculateFoodNutrition,
  convertQuantityToGrams,
  PREP_METHOD_PROFILES,
  sumFoodLogs,
  validateFoodQuantity,
} from '../utils/nutrition';
import { FoodImage } from '../components/FoodImage';

const MEAL_TABS: Array<{ key: MealCategory | 'all'; label: string }> = [
  { key: 'all', label: 'All Meals' },
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'pre_workout', label: 'Pre-workout' },
  { key: 'post_workout', label: 'Post-workout' },
  { key: 'evening_snack', label: 'Evening snack' },
  { key: 'dinner', label: 'Dinner' },
];

interface FoodLogViewProps {
  db: FitTrackDB;
  allFoods: FoodItem[];
  selectedDate: string;
  currentTime: string;
  editingEntry: FoodLogEntry | null;
  onStartEdit: (entry: FoodLogEntry) => void;
  onClearEditing: () => void;
  onSaveEntry: (entry: FoodLogEntry) => void;
  onDeleteEntry: (entry: FoodLogEntry) => void;
  onDuplicateEntry: (entry: FoodLogEntry) => void;
  onCopyFromDate: (sourceDate: string) => void;
  onApplyTemplate: (template: MealTemplate) => void;
  onToggleFavorite: (foodId: string) => void;
}

export const FoodLogView: React.FC<FoodLogViewProps> = ({
  db,
  allFoods,
  selectedDate,
  currentTime,
  editingEntry,
  onStartEdit,
  onClearEditing,
  onSaveEntry,
  onDeleteEntry,
  onDuplicateEntry,
  onCopyFromDate,
  onApplyTemplate,
  onToggleFavorite,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [mealFilter, setMealFilter] = useState<MealCategory | 'all'>('all');
  const [sortBy, setSortBy] = useState<'time' | 'calories' | 'protein'>('time');
  const [copyDate, setCopyDate] = useState(addDays(selectedDate, -1));

  // Form state
  const [selectedFoodId, setSelectedFoodId] = useState<string>(allFoods[0]?.id ?? '');
  const [quantity, setQuantity] = useState<string>('100');
  const [unit, setUnit] = useState<ServingUnit>('g');
  const [mealCategory, setMealCategory] = useState<MealCategory>('lunch');
  const [time, setTime] = useState<string>(currentTime);
  const [prepMethod, setPrepMethod] = useState<PrepMethod>('raw');
  const [oilMl, setOilMl] = useState<string>('0');
  const [extraName, setExtraName] = useState('');
  const [extraKcal, setExtraKcal] = useState('');
  const [notes, setNotes] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [formError, setFormError] = useState('');
  const [quickTab, setQuickTab] = useState<'search' | 'favorites' | 'recent' | 'templates'>('search');

  React.useEffect(() => {
    if (editingEntry) {
      setSelectedFoodId(editingEntry.foodId);
      setQuantity(String(editingEntry.quantity));
      setUnit(editingEntry.unit);
      setMealCategory(editingEntry.mealCategory);
      setTime(editingEntry.time);
      setPrepMethod(editingEntry.prepMethod);
      setOilMl(String(editingEntry.cookingOilMl ?? 0));
      setNotes(editingEntry.notes ?? '');
      setPhotoUrl(editingEntry.photoUrl ?? '');
      setFormError('');
    }
  }, [editingEntry]);

  const dayLogs = useMemo(() => {
    let list = db.foodLogs.filter((f) => f.date === selectedDate);
    if (mealFilter !== 'all') list = list.filter((f) => f.mealCategory === mealFilter);
    return [...list].sort((a, b) => {
      if (sortBy === 'calories') return b.calories - a.calories;
      if (sortBy === 'protein') return b.proteinG - a.proteinG;
      return a.time.localeCompare(b.time);
    });
  }, [db.foodLogs, selectedDate, mealFilter, sortBy]);

  const totals = useMemo(
    () => sumFoodLogs(db.foodLogs.filter((f) => f.date === selectedDate)),
    [db.foodLogs, selectedDate]
  );

  const selectedFood = useMemo(
    () => allFoods.find((f) => f.id === selectedFoodId) ?? allFoods[0],
    [allFoods, selectedFoodId]
  );

  const recentFoods = useMemo(() => {
    const seen = new Set<string>();
    const list: FoodItem[] = [];
    for (const log of [...db.foodLogs].reverse()) {
      if (!seen.has(log.foodId)) {
        const found = allFoods.find((f) => f.id === log.foodId);
        if (found) {
          seen.add(log.foodId);
          list.push(found);
        }
      }
      if (list.length >= 16) break;
    }
    return list;
  }, [db.foodLogs, allFoods]);

  const searchResults = useMemo(() => {
    if (quickTab === 'favorites') {
      return allFoods.filter((f) => db.favoriteFoodIds.includes(f.id));
    }
    if (quickTab === 'recent') return recentFoods;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return allFoods.slice(0, 30);
    return allFoods
      .filter((f) => f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q))
      .slice(0, 40);
  }, [allFoods, searchTerm, quickTab, db.favoriteFoodIds, recentFoods]);

  const liveCalc = useMemo(() => {
    if (!selectedFood) return null;
    const qty = Number(quantity);
    const oil = Math.max(0, Number(oilMl) || 0);
    const grams = convertQuantityToGrams(qty, unit, selectedFood.gramsPerUnit);
    const base = calculateFoodNutrition(selectedFood, grams, oil);
    const extraC = Math.max(0, Number(extraKcal) || 0);
    return {
      grams,
      ...base,
      calories: base.calories + extraC,
    };
  }, [selectedFood, quantity, unit, oilMl, extraKcal]);

  const selectFood = (food: FoodItem) => {
    setSelectedFoodId(food.id);
    setQuantity(String(food.defaultServingSize));
    setUnit(food.servingUnit);
    setPrepMethod(food.prepMethod ?? 'raw');
    setFormError('');
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setFormError('Food photo must be smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPhotoUrl(String(reader.result ?? ''));
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFood || !liveCalc) return;
    const qty = Number(quantity);
    const err = validateFoodQuantity(qty);
    if (err) {
      setFormError(err);
      return;
    }
    const extraC = Math.max(0, Number(extraKcal) || 0);
    const entry: FoodLogEntry = {
      id: editingEntry ? editingEntry.id : `fl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: editingEntry ? editingEntry.date : selectedDate,
      time: time || currentTime,
      mealCategory,
      foodId: selectedFood.id,
      foodName: extraName.trim() ? `${selectedFood.name} + ${extraName.trim()}` : selectedFood.name,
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
      extras: extraC > 0 ? [{ id: 'ex', name: extraName.trim() || 'Extra', grams: 0, calories: extraC, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 }] : undefined,
      notes: notes.trim() || undefined,
      photoUrl: photoUrl || undefined,
      createdAt: editingEntry ? editingEntry.createdAt : new Date().toISOString(),
    };
    onSaveEntry(entry);
    setExtraName('');
    setExtraKcal('');
    setNotes('');
    setOilMl('0');
    setPhotoUrl('');
    onClearEditing();
  };

  const cardCls =
    'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Smart Food Log</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5 tabular-nums">
            {totals.calories.toLocaleString()} / {db.goals.calories.toLocaleString()} kcal · Protein {totals.proteinG}g · Carbs {totals.carbsG}g · Fat {totals.fatG}g · Fiber {totals.fiberG}g
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={copyDate}
            onChange={(e) => setCopyDate(e.target.value)}
            aria-label="Date to copy meals from"
            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] text-xs"
          />
          <button
            type="button"
            onClick={() => onCopyFromDate(copyDate)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#293548] bg-white dark:bg-[#151E2E] text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy Meals
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Add / Edit Form */}
        <section className={`${cardCls} xl:col-span-5`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">
              {editingEntry ? `Editing: ${editingEntry.foodName}` : 'Add Food Entry'}
            </h2>
            {editingEntry && (
              <button
                type="button"
                onClick={onClearEditing}
                className="text-xs text-[#64748B] hover:underline"
              >
                Cancel edit
              </button>
            )}
          </div>

          {/* Source switcher */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] mb-3">
            {([
              { key: 'search', label: 'Search' },
              { key: 'favorites', label: 'Favorites' },
              { key: 'recent', label: 'Recent' },
              { key: 'templates', label: 'Templates' },
            ] as const).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setQuickTab(t.key)}
                className={`py-1.5 text-[11px] font-medium rounded-md transition-colors ${
                  quickTab === t.key
                    ? 'bg-white dark:bg-[#151E2E] text-[#172033] dark:text-[#F8FAFC] shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {quickTab === 'templates' ? (
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {db.mealTemplates.length === 0 ? (
                <p className="text-xs text-[#64748B] py-6 text-center">No meal templates yet. Create them in Food Database.</p>
              ) : (
                db.mealTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-3 rounded-xl border border-[#E2E8F0] dark:border-[#293548] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{tpl.name}</div>
                      <div className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                        {tpl.items.length} items · {tpl.totalCalories} kcal · P {tpl.totalProteinG}g
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyTemplate(tpl)}
                      className="px-3 py-1.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-xs font-medium whitespace-nowrap"
                    >
                      Log Meal
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {quickTab === 'search' && (
                <div className="relative">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search chicken, oats, idli, paneer, rice…"
                    aria-label="Search food database"
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]/30"
                  />
                </div>
              )}

              <div className="max-h-40 overflow-y-auto rounded-lg border border-[#E2E8F0] dark:border-[#293548] divide-y divide-[#E2E8F0]/70 dark:divide-[#293548]/70">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-xs text-center text-[#64748B]">No matching foods found.</div>
                ) : (
                  searchResults.map((food) => {
                    const isFav = db.favoriteFoodIds.includes(food.id);
                    return (
                      <div
                        key={food.id}
                        className={`flex items-center gap-2 px-3 py-2 text-xs transition-colors ${
                          selectedFood?.id === food.id
                            ? 'bg-emerald-50 dark:bg-emerald-500/15'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectFood(food)}
                          className="flex-1 min-w-0 text-left flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-medium">{food.name}</span>
                          <span className="font-mono-num text-[#64748B] dark:text-[#94A3B8] shrink-0">
                            {food.caloriesPer100g} kcal · P {food.proteinPer100g}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={isFav ? `Remove ${food.name} from favorites` : `Favorite ${food.name}`}
                          onClick={() => onToggleFavorite(food.id)}
                          className={`p-1 shrink-0 ${isFav ? 'text-[#F59E0B]' : 'text-slate-300 dark:text-slate-600 hover:text-[#F59E0B]'}`}
                        >
                          <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {formError && (
                <p className="text-xs text-red-600 dark:text-red-400">{formError}</p>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">Quantity</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as ServingUnit)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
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
                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">Oil (ml)</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={oilMl}
                    onChange={(e) => setOilMl(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">Meal</label>
                  <select
                    value={mealCategory}
                    onChange={(e) => setMealCategory(e.target.value as MealCategory)}
                    className="w-full px-2 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs"
                  >
                    {MEAL_TABS.filter((m) => m.key !== 'all').map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">Prep</label>
                  <select
                    value={prepMethod}
                    onChange={(e) => setPrepMethod(e.target.value as PrepMethod)}
                    className="w-full px-2 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs"
                  >
                    {Object.entries(PREP_METHOD_PROFILES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#64748B] mb-1">Time</label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Extra ingredient (optional)"
                  value={extraName}
                  onChange={(e) => setExtraName(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Extra kcal"
                  value={extraKcal}
                  onChange={(e) => setExtraKcal(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Notes (optional)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs"
                />
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#293548] text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap">
                  <Camera className="w-3.5 h-3.5" />
                  Photo
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              </div>

              {/* Instant Live Nutrition Calculation */}
              {liveCalc && selectedFood && (
                <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548]">
                  <div className="flex items-baseline justify-between mb-1">
                    <span className="text-xs font-medium truncate pr-2">{selectedFood.name}</span>
                    <span className="text-sm font-bold font-mono-num text-[#16A34A] dark:text-[#22C55E]">
                      {liveCalc.calories} kcal
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1 text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                    <div>P: <strong className="text-[#172033] dark:text-[#F8FAFC]">{liveCalc.proteinG}g</strong></div>
                    <div>C: <strong className="text-[#172033] dark:text-[#F8FAFC]">{liveCalc.carbsG}g</strong></div>
                    <div>F: <strong className="text-[#172033] dark:text-[#F8FAFC]">{liveCalc.fatG}g</strong></div>
                    <div>Fib: {liveCalc.fiberG}g</div>
                    <div>Na: {liveCalc.sodiumMg}mg</div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-sm font-semibold hover:bg-[#15803D] transition-colors"
              >
                <Plus className="w-4 h-4" />
                {editingEntry ? 'Update Food Log' : 'Save Food Entry'}
              </button>
            </form>
          )}
        </section>

        {/* Logged Meals List */}
        <section className={`${cardCls} xl:col-span-7`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap gap-1">
              {MEAL_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setMealFilter(tab.key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    mealFilter === tab.key
                      ? 'bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120]'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'time' | 'calories' | 'protein')}
              aria-label="Sort entries"
              className="px-2.5 py-1 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs"
            >
              <option value="time">Sort: Time</option>
              <option value="calories">Sort: Calories</option>
              <option value="protein">Sort: Protein</option>
            </select>
          </div>

          {dayLogs.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
              No logged foods match this view.
            </div>
          ) : (
            <ul className="divide-y divide-[#E2E8F0] dark:divide-[#293548]">
              {dayLogs.map((entry) => (
                <li key={entry.id} className="py-3 flex items-center gap-3">
                  <FoodImage
                    src={entry.photoUrl || entry.imageUrl}
                    alt={entry.foodName}
                    category={entry.category}
                    className="w-12 h-12 rounded-xl"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{entry.foodName}</div>
                    <div className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums truncate">
                      {entry.time} · {entry.mealCategory.replace('_', ' ')} · {entry.quantity} {entry.unit} ({entry.gramsEquivalent}g)
                      {entry.cookingOilMl ? ` · +${entry.cookingOilMl}ml oil` : ''}
                    </div>
                    <div className="text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                      P {entry.proteinG}g · C {entry.carbsG}g · F {entry.fatG}g · Fib {entry.fiberG}g · Sugar {entry.sugarG}g · Na {entry.sodiumMg}mg
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold font-mono-num">{entry.calories}</div>
                    <div className="text-[11px] text-[#64748B]">kcal</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`Duplicate ${entry.foodName}`}
                      onClick={() => onDuplicateEntry(entry)}
                      className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${entry.foodName}`}
                      onClick={() => onStartEdit(entry)}
                      className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${entry.foodName}`}
                      onClick={() => onDeleteEntry(entry)}
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
