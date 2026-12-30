import React, { useMemo, useState } from 'react';
import { Check, Download, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import type {
  FitTrackDB,
  FoodItem,
  GroceryItem,
  MealCategory,
  MealPlanItem,
} from '../types/fittrack';
import { formatShortWeekday, getWeekDates } from '../utils/date';
import { calculateFoodNutrition, classifyGroceryGroup, consolidateGroceryList } from '../utils/nutrition';
import { downloadFile } from '../utils/pdfReport';

interface MealPlannerViewProps {
  db: FitTrackDB;
  allFoods: FoodItem[];
  selectedDate: string;
  onAddPlanItem: (item: MealPlanItem) => void;
  onDeletePlanItem: (id: string) => void;
  onMarkPlanEaten: (item: MealPlanItem) => void;
  onUpdateGrocery: (items: GroceryItem[]) => void;
}

export const MealPlannerView: React.FC<MealPlannerViewProps> = ({
  db,
  allFoods,
  selectedDate,
  onAddPlanItem,
  onDeletePlanItem,
  onMarkPlanEaten,
  onUpdateGrocery,
}) => {
  const [view, setView] = useState<'planner' | 'grocery'>('planner');
  const [planDate, setPlanDate] = useState(selectedDate);
  const [mealCat, setMealCat] = useState<MealCategory>('lunch');
  const [foodId, setFoodId] = useState('pr-chicken-breast-raw');
  const [qty, setQty] = useState('200');
  const [customGroceryName, setCustomGroceryName] = useState('');
  const [customGroceryQty, setCustomGroceryQty] = useState('1');
  const [customGroceryUnit, setCustomGroceryUnit] = useState('pack');

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const consolidated = useMemo(() => {
    const weekPlans = db.mealPlans.filter((p) => weekDates.includes(p.date));
    const base = consolidateGroceryList(weekPlans, db.groceryItems.filter((g) => g.isCustom));
    // Preserve purchased state from saved items
    const purchasedMap = new Set(db.groceryItems.filter((g) => g.purchased).map((g) => g.id));
    return base.map((item) => ({
      ...item,
      purchased: purchasedMap.has(item.id) || item.purchased,
    }));
  }, [db.mealPlans, db.groceryItems, weekDates]);

  const groupedGrocery = useMemo(() => {
    const map = new Map<GroceryItem['group'], GroceryItem[]>();
    for (const g of consolidated) {
      const list = map.get(g.group) ?? [];
      list.push(g);
      map.set(g.group, list);
    }
    return Array.from(map.entries());
  }, [consolidated]);

  const handleAddPlan = (e: React.FormEvent) => {
    e.preventDefault();
    const f = allFoods.find((x) => x.id === foodId);
    const amount = Number(qty);
    if (!f || !Number.isFinite(amount) || amount <= 0) return;
    const grams = f.servingUnit === 'g' || f.servingUnit === 'ml' ? amount : amount * f.gramsPerUnit;
    const n = calculateFoodNutrition(f, grams);
    onAddPlanItem({
      id: `mp-${Date.now()}`,
      date: planDate,
      mealCategory: mealCat,
      sourceType: 'food',
      sourceId: f.id,
      title: f.name,
      quantity: amount,
      unit: f.servingUnit,
      gramsEquivalent: grams,
      calories: n.calories,
      proteinG: n.proteinG,
      carbsG: n.carbsG,
      fatG: n.fatG,
      fiberG: n.fiberG,
      eaten: false,
    });
  };

  const handleTogglePurchased = (item: GroceryItem) => {
    const exists = db.groceryItems.find((g) => g.id === item.id);
    if (exists) {
      onUpdateGrocery(
        db.groceryItems.map((g) => (g.id === item.id ? { ...g, purchased: !g.purchased } : g))
      );
    } else {
      onUpdateGrocery([...db.groceryItems, { ...item, purchased: true }]);
    }
  };

  const handleAddCustomGrocery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customGroceryName.trim()) return;
    const item: GroceryItem = {
      id: `gc-${Date.now()}`,
      name: customGroceryName.trim(),
      group: classifyGroceryGroup(customGroceryName),
      quantity: Number(customGroceryQty) || 1,
      unit: customGroceryUnit.trim() || 'unit',
      purchased: false,
      isCustom: true,
    };
    onUpdateGrocery([...db.groceryItems, item]);
    setCustomGroceryName('');
  };

  const handleExportList = () => {
    const text = consolidated
      .map((g) => `[${g.purchased ? 'x' : ' '}] ${g.name} — ${g.quantity} ${g.unit} (${g.group})`)
      .join('\n');
    downloadFile(text || 'Grocery list is empty.', `fittrack-grocery-${weekDates[0]}.txt`, 'text/plain');
  };

  const cardCls = 'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Meal Planner & Grocery List</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Planned meals stay separate from consumed totals until marked eaten.
          </p>
        </div>
        <div className="flex gap-1 p-1 rounded-xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548]">
          <button
            type="button"
            onClick={() => setView('planner')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${view === 'planner' ? 'bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120]' : 'text-[#64748B]'}`}
          >
            Weekly Plan
          </button>
          <button
            type="button"
            onClick={() => setView('grocery')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${view === 'grocery' ? 'bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120]' : 'text-[#64748B]'}`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Grocery List ({consolidated.length})
          </button>
        </div>
      </div>

      {view === 'planner' ? (
        <div className="space-y-5">
          <form onSubmit={handleAddPlan} className={`${cardCls} grid grid-cols-1 sm:grid-cols-12 gap-3 items-end`}>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#64748B] mb-1">Day</label>
              <select value={planDate} onChange={(e) => setPlanDate(e.target.value)} className="w-full px-2.5 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs">
                {weekDates.map((d) => (
                  <option key={d} value={d}>{formatShortWeekday(d)}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#64748B] mb-1">Meal</label>
              <select value={mealCat} onChange={(e) => setMealCat(e.target.value as MealCategory)} className="w-full px-2.5 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs">
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="evening_snack">Evening snack</option>
                <option value="dinner">Dinner</option>
                <option value="pre_workout">Pre-workout</option>
                <option value="post_workout">Post-workout</option>
              </select>
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-medium text-[#64748B] mb-1">Food Item</label>
              <select value={foodId} onChange={(e) => setFoodId(e.target.value)} className="w-full px-2.5 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs">
                {allFoods.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#64748B] mb-1">Qty</label>
              <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} className="w-full px-2.5 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num" />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="w-full inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-xs font-semibold">
                <Plus className="w-3.5 h-3.5" /> Add Plan
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {weekDates.map((d) => {
              const items = db.mealPlans.filter((p) => p.date === d);
              const totalKcal = items.reduce((s, i) => s + i.calories, 0);
              const totalPro = Math.round(items.reduce((s, i) => s + i.proteinG, 0) * 10) / 10;
              return (
                <div key={d} className={cardCls}>
                  <div className="flex items-baseline justify-between pb-2 mb-3 border-b border-[#E2E8F0] dark:border-[#293548]">
                    <span className="text-sm font-semibold">{formatShortWeekday(d)}</span>
                    <span className="text-[11px] font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                      {totalKcal} kcal · P {totalPro}g
                    </span>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] py-4 text-center">No planned meals</p>
                  ) : (
                    <ul className="space-y-2.5">
                      {items.map((item) => (
                        <li key={item.id} className="text-xs flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className={`font-medium truncate ${item.eaten ? 'line-through text-[#64748B]' : ''}`}>
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-mono-num">
                              {item.mealCategory.replace('_', ' ')} · {item.quantity}{item.unit} · {item.calories} kcal
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {!item.eaten && (
                              <button
                                type="button"
                                title="Mark as eaten & log"
                                onClick={() => onMarkPlanEaten(item)}
                                className="p-1 rounded text-[#16A34A] hover:bg-emerald-50 dark:hover:bg-emerald-500/15"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Remove ${item.title}`}
                              onClick={() => onDeletePlanItem(item.id)}
                              className="p-1 rounded text-[#64748B] hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className={`${cardCls} flex flex-wrap items-center justify-between gap-3`}>
            <form onSubmit={handleAddCustomGrocery} className="flex flex-wrap gap-2 flex-1">
              <input type="text" placeholder="Add custom item…" value={customGroceryName} onChange={(e) => setCustomGroceryName(e.target.value)} className="px-3 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs min-w-[180px]" />
              <input type="number" min="0.1" step="any" value={customGroceryQty} onChange={(e) => setCustomGroceryQty(e.target.value)} className="w-16 px-2 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num" />
              <input type="text" value={customGroceryUnit} onChange={(e) => setCustomGroceryUnit(e.target.value)} className="w-20 px-2 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs" />
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-medium">Add</button>
            </form>
            <button type="button" onClick={handleExportList} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#293548] text-xs font-medium">
              <Download className="w-3.5 h-3.5" /> Export List
            </button>
          </div>

          {groupedGrocery.length === 0 ? (
            <div className={`${cardCls} text-center py-10 text-sm text-[#64748B]`}>
              Plan meals for this week to automatically generate your consolidated grocery list.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groupedGrocery.map(([group, items]) => (
                <div key={group} className={cardCls}>
                  <h3 className="text-sm font-semibold pb-2 mb-2 border-b border-[#E2E8F0] dark:border-[#293548]">{group}</h3>
                  <ul className="space-y-2">
                    {items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-2 text-xs">
                        <label className="flex items-center gap-2 cursor-pointer min-w-0">
                          <input
                            type="checkbox"
                            checked={item.purchased}
                            onChange={() => handleTogglePurchased(item)}
                            className="accent-[#16A34A] w-4 h-4 shrink-0"
                          />
                          <span className={`truncate ${item.purchased ? 'line-through text-[#64748B]' : ''}`}>{item.name}</span>
                        </label>
                        <span className="font-mono-num text-[#64748B] shrink-0">
                          {item.quantity} {item.unit}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
