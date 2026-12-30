import React, { useMemo, useState } from 'react';
import { Barcode, Plus, Search, Star, Trash2 } from 'lucide-react';
import type {
  DietType,
  FitTrackDB,
  FoodCategory,
  FoodItem,
  MealCategory,
  MealTemplate,
  PrepMethod,
  Recipe,
  ServingUnit,
} from '../types/fittrack';
import { FOOD_CATEGORIES } from '../data/foods';
import {
  calculateFoodNutrition,
  calculateRawCookedAdjusted,
  calculateRecipeNutrition,
  PREP_METHOD_PROFILES,
} from '../utils/nutrition';
import { FoodImage } from '../components/FoodImage';

interface FoodDatabaseViewProps {
  db: FitTrackDB;
  allFoods: FoodItem[];
  initialSearch?: string;
  onToggleFavorite: (foodId: string) => void;
  onAddCustomFood: (food: FoodItem) => void;
  onDeleteCustomFood: (foodId: string) => void;
  onSaveRecipe: (recipe: Recipe, addToFoodDB: boolean) => void;
  onDeleteRecipe: (recipeId: string) => void;
  onSaveTemplate: (tpl: MealTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onLogFoodQuick: (food: FoodItem, quantity: number, unit: ServingUnit) => void;
  onLogTemplate: (tpl: MealTemplate) => void;
}

export const FoodDatabaseView: React.FC<FoodDatabaseViewProps> = ({
  db,
  allFoods,
  initialSearch = '',
  onToggleFavorite,
  onAddCustomFood,
  onDeleteCustomFood,
  onSaveRecipe,
  onDeleteRecipe,
  onSaveTemplate,
  onDeleteTemplate,
  onLogFoodQuick,
  onLogTemplate,
}) => {
  const [subTab, setSubTab] = useState<'database' | 'raw-cooked' | 'recipes' | 'templates' | 'barcode'>('database');
  const [search, setSearch] = useState(initialSearch);
  const [catFilter, setCatFilter] = useState<FoodCategory | 'All'>('All');
  const [dietFilter, setDietFilter] = useState<'all' | DietType>('all');
  const [showCustomForm, setShowCustomForm] = useState(false);

  // Custom Food form
  const [cfName, setCfName] = useState('');
  const [cfCat, setCfCat] = useState<FoodCategory>('Custom');
  const [cfDiet, setCfDiet] = useState<DietType>('veg');
  const [cfKcal, setCfKcal] = useState('');
  const [cfPro, setCfPro] = useState('');
  const [cfCarbs, setCfCarbs] = useState('');
  const [cfFat, setCfFat] = useState('');
  const [cfFib, setCfFib] = useState('0');
  const [cfError, setCfError] = useState('');

  // Raw vs Cooked Calculator
  const [rcFoodId, setRcFoodId] = useState('pr-chicken-breast-raw');
  const [rcWeight, setRcWeight] = useState('200');
  const [rcBasis, setRcBasis] = useState<'raw' | 'cooked'>('cooked');
  const [rcMethod, setRcMethod] = useState<PrepMethod>('air_fried');
  const [rcEdiblePct, setRcEdiblePct] = useState('100');

  // Recipe Builder
  const [recName, setRecName] = useState('');
  const [recServings, setRecServings] = useState('2');
  const [recCookedG, setRecCookedG] = useState('240');
  const [recIngFoodId, setRecIngFoodId] = useState('pr-chicken-breast-raw');
  const [recIngGrams, setRecIngGrams] = useState('300');
  const [recDraftIngs, setRecDraftIngs] = useState<Recipe['ingredients']>([]);

  // Meal Template Builder
  const [tplName, setTplName] = useState('');
  const [tplCat, setTplCat] = useState<MealCategory>('breakfast');
  const [tplFoodId, setTplFoodId] = useState('bf-oats-plain');
  const [tplQty, setTplQty] = useState('60');
  const [tplDraftItems, setTplDraftItems] = useState<MealTemplate['items']>([]);

  // Barcode Lookup
  const [barcode, setBarcode] = useState('');
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeResult, setBarcodeResult] = useState<any>(null);
  const [barcodeErr, setBarcodeErr] = useState('');

  React.useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allFoods.filter((f) => {
      if (catFilter !== 'All' && f.category !== catFilter) return false;
      if (dietFilter !== 'all' && f.dietType !== dietFilter) return false;
      if (q && !f.name.toLowerCase().includes(q) && !f.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allFoods, search, catFilter, dietFilter]);

  const rcFood = allFoods.find((f) => f.id === rcFoodId) ?? allFoods[0];
  const rcCalc = useMemo(
    () =>
      rcFood
        ? calculateRawCookedAdjusted(
            rcFood,
            Number(rcWeight) || 0,
            rcBasis,
            rcMethod,
            Number(rcEdiblePct) || 100
          )
        : null,
    [rcFood, rcWeight, rcBasis, rcMethod, rcEdiblePct]
  );

  const recSummary = useMemo(
    () => calculateRecipeNutrition(recDraftIngs, Number(recCookedG) || 0, Number(recServings) || 1),
    [recDraftIngs, recCookedG, recServings]
  );

  const handleCreateCustomFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfName.trim()) {
      setCfError('Food name is required.');
      return;
    }
    const kcal = Number(cfKcal);
    if (!Number.isFinite(kcal) || kcal < 0) {
      setCfError('Enter valid calories per 100g.');
      return;
    }
    const newFood: FoodItem = {
      id: `cf-${Date.now()}`,
      name: cfName.trim(),
      category: cfCat,
      caloriesPer100g: Math.round(kcal),
      proteinPer100g: Number(cfPro) || 0,
      carbsPer100g: Number(cfCarbs) || 0,
      fatPer100g: Number(cfFat) || 0,
      fiberPer100g: Number(cfFib) || 0,
      sugarPer100g: 0,
      sodiumMgPer100g: 0,
      defaultServingSize: 100,
      servingUnit: 'g',
      gramsPerUnit: 1,
      rawOrCooked: 'ready',
      dietType: cfDiet,
      dataSource: 'Custom entry',
      isCustom: true,
    };
    onAddCustomFood(newFood);
    setCfName('');
    setCfKcal('');
    setCfPro('');
    setCfCarbs('');
    setCfFat('');
    setCfError('');
    setShowCustomForm(false);
  };

  const handleAddRecipeIngredient = () => {
    const f = allFoods.find((x) => x.id === recIngFoodId);
    const grams = Number(recIngGrams);
    if (!f || !Number.isFinite(grams) || grams <= 0) return;
    const n = calculateFoodNutrition(f, grams);
    setRecDraftIngs((prev) => [...prev, { foodId: f.id, foodName: f.name, grams, ...n }]);
  };

  const handleSaveRecipe = () => {
    if (!recName.trim() || recDraftIngs.length === 0) return;
    const recipe: Recipe = {
      id: `rec-${Date.now()}`,
      name: recName.trim(),
      ingredients: recDraftIngs,
      cookedWeightG: Number(recCookedG) || recDraftIngs.reduce((s, i) => s + i.grams, 0),
      servings: Math.max(1, Number(recServings) || 1),
      totalCalories: recSummary.total.calories,
      totalProteinG: recSummary.total.proteinG,
      totalCarbsG: recSummary.total.carbsG,
      totalFatG: recSummary.total.fatG,
      totalFiberG: recSummary.total.fiberG,
      totalSugarG: recSummary.total.sugarG,
      totalSodiumMg: recSummary.total.sodiumMg,
      createdAt: new Date().toISOString(),
    };
    onSaveRecipe(recipe, true);
    setRecName('');
    setRecDraftIngs([]);
  };

  const handleAddTemplateItem = () => {
    const f = allFoods.find((x) => x.id === tplFoodId);
    const qty = Number(tplQty);
    if (!f || !Number.isFinite(qty) || qty <= 0) return;
    const grams = f.servingUnit === 'g' || f.servingUnit === 'ml' ? qty : qty * f.gramsPerUnit;
    const n = calculateFoodNutrition(f, grams);
    setTplDraftItems((prev) => [
      ...prev,
      {
        foodId: f.id,
        foodName: f.name,
        quantity: qty,
        unit: f.servingUnit,
        gramsEquivalent: grams,
        calories: n.calories,
        proteinG: n.proteinG,
        carbsG: n.carbsG,
        fatG: n.fatG,
        fiberG: n.fiberG,
      },
    ]);
  };

  const handleSaveTemplate = () => {
    if (!tplName.trim() || tplDraftItems.length === 0) return;
    const tpl: MealTemplate = {
      id: `mt-${Date.now()}`,
      name: tplName.trim(),
      mealCategory: tplCat,
      items: tplDraftItems,
      totalCalories: Math.round(tplDraftItems.reduce((s, i) => s + i.calories, 0)),
      totalProteinG: Math.round(tplDraftItems.reduce((s, i) => s + i.proteinG, 0) * 10) / 10,
      totalCarbsG: Math.round(tplDraftItems.reduce((s, i) => s + i.carbsG, 0) * 10) / 10,
      totalFatG: Math.round(tplDraftItems.reduce((s, i) => s + i.fatG, 0) * 10) / 10,
      totalFiberG: Math.round(tplDraftItems.reduce((s, i) => s + i.fiberG, 0) * 10) / 10,
      createdAt: new Date().toISOString(),
    };
    onSaveTemplate(tpl);
    setTplName('');
    setTplDraftItems([]);
  };

  const handleBarcodeLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBarcodeErr('');
    setBarcodeResult(null);
    const localMatch = allFoods.find((f) => f.barcode === barcode.trim());
    if (localMatch) {
      setBarcodeResult({ ...localMatch, source: 'Local FitTrack database' });
      return;
    }
    setBarcodeLoading(true);
    try {
      const r = await fetch(`/api/barcode/${encodeURIComponent(barcode.trim())}`);
      const json = await r.json();
      if (!r.ok) {
        setBarcodeErr(json.error || 'Product not found.');
      } else {
        setBarcodeResult({ ...json, source: 'OpenFoodFacts (approx.)' });
      }
    } catch {
      setBarcodeErr('Unable to reach barcode database while offline.');
    } finally {
      setBarcodeLoading(false);
    }
  };

  const cardCls = 'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Food Database & Kitchen Tools</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            {allFoods.length} foods · Values labeled approximate from IFCT 2017 / USDA sources
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSubTab('database');
            setShowCustomForm((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-xs font-semibold whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Custom Food
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] w-fit">
        {(
          [
            { id: 'database', label: 'All Foods' },
            { id: 'raw-cooked', label: 'Raw vs Cooked' },
            { id: 'recipes', label: 'Recipe Builder' },
            { id: 'templates', label: 'Meal Templates' },
            { id: 'barcode', label: 'Barcode Lookup' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              subTab === t.id
                ? 'bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120]'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#172033] dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'database' && (
        <div className="space-y-4">
          {showCustomForm && (
            <form onSubmit={handleCreateCustomFood} className={`${cardCls} space-y-3`}>
              <h2 className="text-sm font-semibold">Create Custom Food (per 100g)</h2>
              {cfError && <p className="text-xs text-red-600">{cfError}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  placeholder="Food name *"
                  value={cfName}
                  onChange={(e) => setCfName(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
                />
                <select
                  value={cfCat}
                  onChange={(e) => setCfCat(e.target.value as FoodCategory)}
                  className="px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
                >
                  {FOOD_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={cfDiet}
                  onChange={(e) => setCfDiet(e.target.value as DietType)}
                  className="px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
                >
                  <option value="veg">Vegetarian</option>
                  <option value="egg">Eggetarian</option>
                  <option value="non_veg">Non-vegetarian</option>
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <input type="number" step="any" placeholder="Calories *" value={cfKcal} onChange={(e) => setCfKcal(e.target.value)} className="px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num" />
                <input type="number" step="any" placeholder="Protein g" value={cfPro} onChange={(e) => setCfPro(e.target.value)} className="px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num" />
                <input type="number" step="any" placeholder="Carbs g" value={cfCarbs} onChange={(e) => setCfCarbs(e.target.value)} className="px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num" />
                <input type="number" step="any" placeholder="Fat g" value={cfFat} onChange={(e) => setCfFat(e.target.value)} className="px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num" />
                <input type="number" step="any" placeholder="Fiber g" value={cfFib} onChange={(e) => setCfFib(e.target.value)} className="px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCustomForm(false)} className="px-3 py-1.5 text-xs rounded-lg border border-[#E2E8F0] dark:border-[#293548]">Cancel</button>
                <button type="submit" className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#16A34A] text-white">Save Food</button>
              </div>
            </form>
          )}

          {/* Filters */}
          <div className={`${cardCls} space-y-3`}>
            <div className="flex flex-wrap gap-3 items-center">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search food name or category…"
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
                />
              </div>
              <select
                value={dietFilter}
                onChange={(e) => setDietFilter(e.target.value as 'all' | DietType)}
                aria-label="Filter by dietary type"
                className="px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
              >
                <option value="all">All diets</option>
                <option value="veg">Vegetarian</option>
                <option value="egg">Eggetarian</option>
                <option value="non_veg">Non-vegetarian</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['All', ...FOOD_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    catFilter === cat
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-[#16A34A] dark:text-[#22C55E]'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Food Table */}
          <div className={`${cardCls} p-0 overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] dark:bg-[#1C273A] text-[#64748B] dark:text-[#94A3B8] border-b border-[#E2E8F0] dark:border-[#293548]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Food Item</th>
                    <th className="py-3 px-3 font-medium">Category</th>
                    <th className="py-3 px-3 font-medium text-right">kcal/100g</th>
                    <th className="py-3 px-3 font-medium text-right">Protein</th>
                    <th className="py-3 px-3 font-medium text-right">Carbs</th>
                    <th className="py-3 px-3 font-medium text-right">Fat</th>
                    <th className="py-3 px-3 font-medium text-right">Fiber</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]/70 dark:divide-[#293548]/70">
                  {filteredFoods.slice(0, 80).map((f) => {
                    const isFav = db.favoriteFoodIds.includes(f.id);
                    return (
                      <tr key={f.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-3">
                            <FoodImage src={f.imageUrl} alt={f.name} category={f.category} className="w-9 h-9 rounded-lg" />
                            <div className="min-w-0">
                              <div className="font-medium text-[#172033] dark:text-[#F8FAFC] truncate max-w-[260px]">
                                {f.name}
                              </div>
                              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                                {f.rawOrCooked} · {f.dietType === 'non_veg' ? 'Non-veg' : f.dietType === 'egg' ? 'Egg' : 'Veg'} · {f.dataSource}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">{f.category}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-semibold">{f.caloriesPer100g}</td>
                        <td className="py-2.5 px-3 text-right font-mono-num text-[#16A34A] dark:text-[#22C55E]">{f.proteinPer100g}g</td>
                        <td className="py-2.5 px-3 text-right font-mono-num">{f.carbsPer100g}g</td>
                        <td className="py-2.5 px-3 text-right font-mono-num">{f.fatPer100g}g</td>
                        <td className="py-2.5 px-3 text-right font-mono-num">{f.fiberPer100g}g</td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Favorite ${f.name}`}
                              onClick={() => onToggleFavorite(f.id)}
                              className={`p-1 ${isFav ? 'text-[#F59E0B]' : 'text-slate-300 dark:text-slate-600'}`}
                            >
                              <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onLogFoodQuick(f, f.defaultServingSize, f.servingUnit)}
                              className="px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-[#16A34A] dark:text-[#22C55E] font-medium hover:bg-emerald-100 dark:hover:bg-emerald-500/25"
                            >
                              + Log
                            </button>
                            {f.isCustom && (
                              <button
                                type="button"
                                aria-label={`Delete custom food ${f.name}`}
                                onClick={() => onDeleteCustomFood(f.id)}
                                className="p-1 text-[#64748B] hover:text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filteredFoods.length > 80 && (
              <div className="p-3 text-center text-xs text-[#64748B] border-t border-[#E2E8F0] dark:border-[#293548]">
                Showing first 80 of {filteredFoods.length} foods. Refine your search to narrow results.
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'raw-cooked' && rcFood && rcCalc && (
        <section className={`${cardCls} max-w-2xl space-y-5`}>
          <div>
            <h2 className="text-base font-semibold">Raw vs Cooked Food Calculator</h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
              Avoids treating 100 g of raw meat or grains as identical to 100 g cooked. Estimates yield loss and oil absorption.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Select Food</label>
              <select
                value={rcFoodId}
                onChange={(e) => setRcFoodId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
              >
                {allFoods.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.rawOrCooked})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Preparation Method</label>
              <select
                value={rcMethod}
                onChange={(e) => setRcMethod(e.target.value as PrepMethod)}
                className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
              >
                {Object.entries(PREP_METHOD_PROFILES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label} (yield ~{Math.round(v.yieldFactor * 100)}%)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Weight you measured (g)</label>
              <input
                type="number"
                min="1"
                value={rcWeight}
                onChange={(e) => setRcWeight(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Weight basis</label>
                <select
                  value={rcBasis}
                  onChange={(e) => setRcBasis(e.target.value as 'raw' | 'cooked')}
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
                >
                  <option value="raw">Raw</option>
                  <option value="cooked">Cooked</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Edible %</label>
                <input
                  type="number"
                  min="10"
                  max="100"
                  value={rcEdiblePct}
                  onChange={(e) => setRcEdiblePct(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num"
                />
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] space-y-3">
            <div className="flex flex-wrap justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <span>Raw equivalent: <strong className="text-[#172033] dark:text-[#F8FAFC] font-mono-num">{rcCalc.effectiveRawGrams} g</strong></span>
              <span>Estimated cooked: <strong className="text-[#172033] dark:text-[#F8FAFC] font-mono-num">{rcCalc.estimatedCookedGrams} g</strong></span>
            </div>
            <div className="grid grid-cols-4 gap-3 text-center pt-2 border-t border-[#E2E8F0] dark:border-[#293548]">
              <div><div className="text-[11px] text-[#64748B]">Calories</div><div className="text-lg font-bold font-mono-num text-[#16A34A] dark:text-[#22C55E]">{rcCalc.nutrition.calories}</div></div>
              <div><div className="text-[11px] text-[#64748B]">Protein</div><div className="text-lg font-bold font-mono-num">{rcCalc.nutrition.proteinG}g</div></div>
              <div><div className="text-[11px] text-[#64748B]">Carbs</div><div className="text-lg font-bold font-mono-num">{rcCalc.nutrition.carbsG}g</div></div>
              <div><div className="text-[11px] text-[#64748B]">Fat</div><div className="text-lg font-bold font-mono-num">{rcCalc.nutrition.fatG}g</div></div>
            </div>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {PREP_METHOD_PROFILES[rcMethod].note} For exact cooking fat tracking, weigh oil separately.
            </p>
          </div>
        </section>
      )}

      {subTab === 'recipes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className={`${cardCls} lg:col-span-6 space-y-4`}>
            <h2 className="text-base font-semibold">Custom Recipe Builder</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input type="text" placeholder="Recipe name (e.g. Air-fried chicken)" value={recName} onChange={(e) => setRecName(e.target.value)} className="sm:col-span-3 px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm" />
              <div>
                <label className="block text-[11px] text-[#64748B] mb-1">Final cooked g</label>
                <input type="number" min="1" value={recCookedG} onChange={(e) => setRecCookedG(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num" />
              </div>
              <div>
                <label className="block text-[11px] text-[#64748B] mb-1">Servings</label>
                <input type="number" min="1" value={recServings} onChange={(e) => setRecServings(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num" />
              </div>
            </div>
            <div className="flex gap-2">
              <select value={recIngFoodId} onChange={(e) => setRecIngFoodId(e.target.value)} className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs">
                {allFoods.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
              <input type="number" min="1" value={recIngGrams} onChange={(e) => setRecIngGrams(e.target.value)} className="w-20 px-2.5 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num" />
              <button type="button" onClick={handleAddRecipeIngredient} className="px-3 py-2 rounded-lg bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120] text-xs font-medium whitespace-nowrap">Add g</button>
            </div>
            {recDraftIngs.length > 0 && (
              <ul className="divide-y divide-[#E2E8F0] dark:divide-[#293548] text-xs">
                {recDraftIngs.map((ing, i) => (
                  <li key={`${ing.foodId}-${i}`} className="py-2 flex items-center justify-between">
                    <span>{ing.foodName} ({ing.grams}g)</span>
                    <span className="flex items-center gap-3 font-mono-num">
                      {ing.calories} kcal · P {ing.proteinG}g
                      <button type="button" onClick={() => setRecDraftIngs((prev) => prev.filter((_, idx) => idx !== i))} className="text-red-500">×</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1120] grid grid-cols-3 gap-2 text-xs font-mono-num">
              <div><div className="text-[#64748B]">Total</div><strong>{recSummary.total.calories} kcal · P {recSummary.total.proteinG}g</strong></div>
              <div><div className="text-[#64748B]">Per serving</div><strong>{recSummary.perServing.calories} kcal · P {recSummary.perServing.proteinG}g</strong></div>
              <div><div className="text-[#64748B]">Per 100g</div><strong>{recSummary.per100g.calories} kcal · P {recSummary.per100g.proteinG}g</strong></div>
            </div>
            <button type="button" onClick={handleSaveRecipe} disabled={!recName.trim() || recDraftIngs.length === 0} className="w-full py-2.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] disabled:opacity-40 text-white dark:text-slate-950 text-sm font-semibold">
              Save Recipe to Food Database
            </button>
          </section>

          <section className={`${cardCls} lg:col-span-6 space-y-3`}>
            <h2 className="text-base font-semibold">Saved Recipes ({db.recipes.length})</h2>
            {db.recipes.length === 0 ? (
              <p className="text-xs text-[#64748B] py-6">No saved recipes yet.</p>
            ) : (
              db.recipes.map((r) => (
                <div key={r.id} className="p-4 rounded-xl border border-[#E2E8F0] dark:border-[#293548] space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold">{r.name}</div>
                      <div className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                        {r.servings} servings · {r.cookedWeightG}g cooked · {Math.round(r.totalCalories / r.servings)} kcal/serving · {(r.totalProteinG / r.servings).toFixed(1)}g P
                      </div>
                    </div>
                    <button type="button" aria-label={`Delete recipe ${r.name}`} onClick={() => onDeleteRecipe(r.id)} className="p-1 text-[#64748B] hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {r.ingredients.map((i) => `${i.foodName} ${i.grams}g`).join(' · ')}
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {subTab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className={`${cardCls} lg:col-span-5 space-y-3`}>
            <h2 className="text-base font-semibold">Create Meal Template</h2>
            <input type="text" placeholder="Template name (e.g. My High-Protein Breakfast)" value={tplName} onChange={(e) => setTplName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm" />
            <select value={tplCat} onChange={(e) => setTplCat(e.target.value as MealCategory)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm">
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="pre_workout">Pre-workout</option>
              <option value="post_workout">Post-workout</option>
              <option value="evening_snack">Evening snack</option>
              <option value="dinner">Dinner</option>
            </select>
            <div className="flex gap-2">
              <select value={tplFoodId} onChange={(e) => setTplFoodId(e.target.value)} className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs">
                {allFoods.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
              <input type="number" min="1" value={tplQty} onChange={(e) => setTplQty(e.target.value)} className="w-20 px-2 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num" />
              <button type="button" onClick={handleAddTemplateItem} className="px-3 py-2 rounded-lg bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120] text-xs font-medium">Add</button>
            </div>
            {tplDraftItems.length > 0 && (
              <ul className="divide-y divide-[#E2E8F0] dark:divide-[#293548] text-xs">
                {tplDraftItems.map((it, idx) => (
                  <li key={`${it.foodId}-${idx}`} className="py-1.5 flex justify-between">
                    <span>{it.foodName} ({it.quantity} {it.unit})</span>
                    <span className="font-mono-num">{it.calories} kcal</span>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" onClick={handleSaveTemplate} disabled={!tplName.trim() || tplDraftItems.length === 0} className="w-full py-2.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] disabled:opacity-40 text-white dark:text-slate-950 text-sm font-semibold">
              Save Template
            </button>
          </section>

          <section className={`${cardCls} lg:col-span-7 space-y-3`}>
            <h2 className="text-base font-semibold">Saved Meal Templates ({db.mealTemplates.length})</h2>
            {db.mealTemplates.map((tpl) => (
              <div key={tpl.id} className="p-4 rounded-xl border border-[#E2E8F0] dark:border-[#293548] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{tpl.name}</div>
                  <div className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {tpl.mealCategory.replace('_', ' ')} · {tpl.totalCalories} kcal · P {tpl.totalProteinG}g · C {tpl.totalCarbsG}g · F {tpl.totalFatG}g
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1 truncate">
                    {tpl.items.map((i) => `${i.foodName}`).join(', ')}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLogTemplate(tpl)}
                    className="px-3 py-1.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-xs font-semibold whitespace-nowrap"
                  >
                    1-Click Log
                  </button>
                  <button type="button" aria-label={`Delete template ${tpl.name}`} onClick={() => onDeleteTemplate(tpl.id)} className="p-1.5 text-[#64748B] hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {subTab === 'barcode' && (
        <section className={`${cardCls} max-w-xl space-y-4`}>
          <div className="flex items-center gap-2">
            <Barcode className="w-5 h-5 text-[#16A34A] dark:text-[#22C55E]" />
            <h2 className="text-base font-semibold">Packaged Food Barcode Lookup</h2>
          </div>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Checks local FitTrack foods first, then queries OpenFoodFacts public database (requires internet). Try sample barcode <code className="font-mono-num">8901058852412</code> or <code className="font-mono-num">8906090571234</code>.
          </p>
          <form onSubmit={handleBarcodeLookup} className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              placeholder="Enter barcode digits…"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num"
            />
            <button type="submit" disabled={barcodeLoading} className="px-4 py-2 rounded-lg bg-[#16A34A] text-white text-sm font-medium whitespace-nowrap">
              {barcodeLoading ? 'Searching…' : 'Lookup'}
            </button>
          </form>
          {barcodeErr && <p className="text-xs text-red-600 dark:text-red-400">{barcodeErr}</p>}
          {barcodeResult && (
            <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] space-y-2">
              <div className="font-semibold text-sm">{barcodeResult.name}</div>
              <div className="text-xs text-[#64748B]">{barcodeResult.source}</div>
              <div className="grid grid-cols-4 gap-2 text-xs font-mono-num pt-2">
                <div><span className="text-[#64748B]">kcal/100g</span><br /><strong>{barcodeResult.caloriesPer100g}</strong></div>
                <div><span className="text-[#64748B]">Protein</span><br /><strong>{barcodeResult.proteinPer100g}g</strong></div>
                <div><span className="text-[#64748B]">Carbs</span><br /><strong>{barcodeResult.carbsPer100g}g</strong></div>
                <div><span className="text-[#64748B]">Fat</span><br /><strong>{barcodeResult.fatPer100g}g</strong></div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onAddCustomFood({
                    id: `bc-${Date.now()}`,
                    name: barcodeResult.name,
                    category: 'Custom',
                    caloriesPer100g: barcodeResult.caloriesPer100g,
                    proteinPer100g: barcodeResult.proteinPer100g,
                    carbsPer100g: barcodeResult.carbsPer100g,
                    fatPer100g: barcodeResult.fatPer100g,
                    fiberPer100g: barcodeResult.fiberPer100g ?? 0,
                    sugarPer100g: barcodeResult.sugarPer100g ?? 0,
                    sodiumMgPer100g: barcodeResult.sodiumMgPer100g ?? 0,
                    defaultServingSize: 100,
                    servingUnit: 'g',
                    gramsPerUnit: 1,
                    rawOrCooked: 'ready',
                    dietType: 'veg',
                    dataSource: barcodeResult.source,
                    isCustom: true,
                    barcode: barcode.trim(),
                  })
                }
                className="mt-2 px-3 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-medium"
              >
                Save to My Foods
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
