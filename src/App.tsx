import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AppSettings,
  BeverageType,
  BodyMeasurement,
  DashboardWidgetsConfig,
  FitTrackDB,
  FoodItem,
  FoodLogEntry,
  GroceryItem,
  Habit,
  MealPlanItem,
  MealTemplate,
  NutritionGoals,
  PageId,
  ProgressPhoto,
  Recipe,
  ServingUnit,
  SleepLog,
  StepLog,
  UserProfile,
  WaterLog,
  WorkoutLog,
} from './types/fittrack';
import { SEED_FOODS } from './data/foods';
import { getLocalDateString, getLocalTimeString } from './utils/date';
import { calculateFoodNutrition } from './utils/nutrition';
import {
  cacheStateOffline,
  enqueueOfflineSync,
  flushOfflineQueue,
  readOfflineState,
} from './utils/offline';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { Layout } from './components/Layout';
import { QuickAddModal } from './components/QuickAddModal';
import { ToastContainer, type ToastItem } from './components/Toast';
import { DashboardView } from './views/DashboardView';
import { FoodLogView } from './views/FoodLogView';
import { FoodDatabaseView } from './views/FoodDatabaseView';
import { MealPlannerView } from './views/MealPlannerView';
import { WaterTrackerView } from './views/WaterTrackerView';
import { WorkoutTrackerView } from './views/WorkoutTrackerView';
import { WeightTrackerView } from './views/WeightTrackerView';
import { MeasurementsView } from './views/MeasurementsView';
import { HabitsView } from './views/HabitsView';
import { RecoveryView } from './views/RecoveryView';
import { AnalyticsView } from './views/AnalyticsView';
import { AssistantView } from './views/AssistantView';
import { ReportsView } from './views/ReportsView';
import { SettingsView } from './views/SettingsView';

export default function App() {
  const [db, setDb] = useState<FitTrackDB | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateString(new Date(), 'Asia/Kolkata'));
  const [globalSearch, setGlobalSearch] = useState('');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddTab, setQuickAddTab] = useState<'food' | 'water' | 'weight'>('food');
  const [editingFoodEntry, setEditingFoodEntry] = useState<FoodLogEntry | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const isOnline = useOnlineStatus();

  const notify = useCallback(
    (message: string, tone: 'success' | 'info' | 'error' = 'success', action?: { label: string; onAction: () => void }) => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone, actionLabel: action?.label, onAction: action?.onAction }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    []
  );

  // Initial load from Express backend with IndexedDB offline fallback
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/state');
        if (!res.ok) throw new Error('Server error');
        const data = (await res.json()) as FitTrackDB;
        if (!active) return;
        setDb(data);
        setSelectedDate(getLocalDateString(new Date(), data.profile.timezone || 'Asia/Kolkata'));
        await cacheStateOffline(data);
      } catch {
        const cached = await readOfflineState();
        if (active && cached) {
          setDb(cached);
          setSelectedDate(getLocalDateString(new Date(), cached.profile.timezone || 'Asia/Kolkata'));
          notify('Loaded offline cached data.', 'info');
        } else if (active) {
          setLoadError('Could not load FitTrack data. Please refresh or check the server.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [notify]);

  // Flush queued offline edits when reconnecting
  useEffect(() => {
    if (isOnline && db) {
      flushOfflineQueue().then((count) => {
        if (count > 0) notify(`Synced ${count} offline update${count > 1 ? 's' : ''}.`, 'info');
      });
    }
  }, [isOnline, db, notify]);

  // Resolve light/dark theme cleanly with Tailwind v4 .dark class
  const resolvedTheme: 'light' | 'dark' = useMemo(() => {
    const pref = db?.settings.theme ?? 'light';
    if (pref === 'dark') return 'dark';
    if (pref === 'light') return 'light';
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }, [db?.settings.theme]);

  useEffect(() => {
    const isDark = resolvedTheme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    const meta = document.getElementById('fittrack-theme-color');
    if (meta) {
      meta.setAttribute('content', isDark ? '#0B1120' : '#F5F7FA');
    }
    try {
      localStorage.setItem('fittrack-theme', db?.settings.theme ?? resolvedTheme);
    } catch {
      /* Ignore storage restrictions */
    }
  }, [resolvedTheme, db?.settings.theme]);

  // Keyboard shortcut: Ctrl+K / Cmd+K opens Quick Add
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickAddTab('food');
        setQuickAddOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Persist helper: updates state optimistically, caches in IndexedDB, and PATCHes Express
  const updateSection = useCallback(
    <K extends keyof FitTrackDB>(section: K, updater: (prev: FitTrackDB[K]) => FitTrackDB[K]) => {
      setDb((prev) => {
        if (!prev) return prev;
        const nextVal = updater(prev[section]);
        const nextDb = { ...prev, [section]: nextVal, meta: { ...prev.meta, lastUpdated: new Date().toISOString() } };
        cacheStateOffline(nextDb);
        if (navigator.onLine) {
          fetch(`/api/section/${section}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: nextVal }),
          }).catch(() => enqueueOfflineSync(section, nextVal));
        } else {
          enqueueOfflineSync(section, nextVal);
        }
        return nextDb;
      });
    },
    []
  );

  // Combine seed foods + custom foods
  const allFoods = useMemo(() => {
    if (!db) return SEED_FOODS;
    return [...db.customFoods, ...SEED_FOODS];
  }, [db]);

  const today = useMemo(
    () => getLocalDateString(new Date(), db?.profile.timezone ?? 'Asia/Kolkata'),
    [db?.profile.timezone]
  );
  const currentTime = getLocalTimeString(new Date(), db?.profile.timezone ?? 'Asia/Kolkata');

  // ---- Handlers ----
  const handleSaveFoodLog = (entry: FoodLogEntry) => {
    updateSection('foodLogs', (prev) => {
      const exists = prev.some((x) => x.id === entry.id);
      return exists ? prev.map((x) => (x.id === entry.id ? entry : x)) : [...prev, entry];
    });
    notify(`Logged ${entry.foodName} (${entry.calories} kcal).`);
  };

  const handleDeleteFoodLog = (entry: FoodLogEntry) => {
    updateSection('foodLogs', (prev) => prev.filter((x) => x.id !== entry.id));
    notify(`Removed ${entry.foodName}.`, 'info', {
      label: 'Undo',
      onAction: () => updateSection('foodLogs', (prev) => [...prev, entry]),
    });
  };

  const handleDuplicateFoodLog = (entry: FoodLogEntry) => {
    const clone: FoodLogEntry = {
      ...entry,
      id: `fl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      date: selectedDate,
      time: currentTime,
      createdAt: new Date().toISOString(),
    };
    handleSaveFoodLog(clone);
  };

  const handleCopyFromDate = (sourceDate: string) => {
    if (!db) return;
    const sourceItems = db.foodLogs.filter((f) => f.date === sourceDate);
    if (sourceItems.length === 0) {
      notify(`No meals found on ${sourceDate}.`, 'info');
      return;
    }
    const clones: FoodLogEntry[] = sourceItems.map((item, idx) => ({
      ...item,
      id: `fl-${Date.now()}-${idx}`,
      date: selectedDate,
      createdAt: new Date().toISOString(),
    }));
    updateSection('foodLogs', (prev) => [...prev, ...clones]);
    notify(`Copied ${clones.length} items from ${sourceDate}.`);
  };

  const handleApplyTemplate = (tpl: MealTemplate) => {
    const entries: FoodLogEntry[] = tpl.items.map((item, idx) => {
      const f = allFoods.find((x) => x.id === item.foodId);
      return {
        id: `fl-${Date.now()}-${idx}`,
        date: selectedDate,
        time: currentTime,
        mealCategory: tpl.mealCategory,
        foodId: item.foodId,
        foodName: item.foodName,
        category: f?.category ?? 'Custom',
        dietType: f?.dietType ?? 'veg',
        imageUrl: f?.imageUrl,
        quantity: item.quantity,
        unit: item.unit,
        gramsEquivalent: item.gramsEquivalent,
        prepMethod: f?.prepMethod ?? 'raw',
        rawOrCooked: f?.rawOrCooked ?? 'cooked',
        calories: item.calories,
        proteinG: item.proteinG,
        carbsG: item.carbsG,
        fatG: item.fatG,
        fiberG: item.fiberG,
        sugarG: 0,
        sodiumMg: 0,
        createdAt: new Date().toISOString(),
      };
    });
    updateSection('foodLogs', (prev) => [...prev, ...entries]);
    notify(`Logged template "${tpl.name}" (${tpl.totalCalories} kcal).`);
  };

  const handleQuickLogFood = (food: FoodItem, quantity: number, unit: ServingUnit) => {
    const grams = unit === 'g' || unit === 'ml' ? quantity : quantity * food.gramsPerUnit;
    const n = calculateFoodNutrition(food, grams);
    handleSaveFoodLog({
      id: `fl-${Date.now()}`,
      date: selectedDate,
      time: currentTime,
      mealCategory: 'lunch',
      foodId: food.id,
      foodName: food.name,
      category: food.category,
      dietType: food.dietType,
      imageUrl: food.imageUrl,
      quantity,
      unit,
      gramsEquivalent: grams,
      prepMethod: food.prepMethod ?? 'raw',
      rawOrCooked: food.rawOrCooked,
      ...n,
      createdAt: new Date().toISOString(),
    });
  };

  const handleAddWater = (amountMl: number, beverageType: BeverageType = 'water', label?: string, calories = 0) => {
    const entry: WaterLog = {
      id: `wl-${Date.now()}`,
      date: selectedDate,
      time: currentTime,
      amountMl,
      beverageType,
      label: label ?? (beverageType === 'water' ? 'Water' : beverageType),
      calories,
      createdAt: new Date().toISOString(),
    };
    updateSection('waterLogs', (prev) => [...prev, entry]);
    notify(`Added +${amountMl} ml hydration.`, 'success', {
      label: 'Undo',
      onAction: () => updateSection('waterLogs', (prev) => prev.filter((x) => x.id !== entry.id)),
    });
  };

  const handleDeleteWater = (entry: WaterLog) => {
    updateSection('waterLogs', (prev) => prev.filter((x) => x.id !== entry.id));
    notify(`Removed ${entry.amountMl} ml entry.`, 'info', {
      label: 'Undo',
      onAction: () => updateSection('waterLogs', (prev) => [...prev, entry]),
    });
  };

  const handleAddWeight = (weightKg: number, notes?: string) => {
    updateSection('weightLogs', (prev) => {
      const idx = prev.findIndex((x) => x.date === selectedDate);
      const next = {
        id: idx >= 0 ? prev[idx].id : `wt-${selectedDate}`,
        date: selectedDate,
        time: currentTime,
        weightKg,
        notes,
        createdAt: new Date().toISOString(),
      };
      return idx >= 0 ? prev.map((x, i) => (i === idx ? next : x)) : [...prev, next];
    });
    updateSection('profile', (prev) => ({ ...prev, currentWeightKg: weightKg }));
    notify(`Weight saved: ${weightKg} kg`);
  };

  const handleToggleHabit = (habitId: string) => {
    updateSection('habitLogs', (prev) => {
      const exists = prev.find((hl) => hl.date === selectedDate && hl.habitId === habitId);
      if (exists) {
        return prev.filter((hl) => !(hl.date === selectedDate && hl.habitId === habitId));
      }
      return [...prev, { id: `hl-${selectedDate}-${habitId}`, date: selectedDate, habitId, completed: true }];
    });
  };

  const handleSaveRecipe = (recipe: Recipe, addToFoodDB: boolean) => {
    updateSection('recipes', (prev) => [recipe, ...prev]);
    if (addToFoodDB) {
      const base = recipe.cookedWeightG > 0 ? recipe.cookedWeightG / 100 : 1;
      const foodItem: FoodItem = {
        id: `rec-food-${recipe.id}`,
        name: `${recipe.name} (Recipe)`,
        category: 'Recipes',
        caloriesPer100g: Math.round(recipe.totalCalories / base),
        proteinPer100g: Math.round((recipe.totalProteinG / base) * 10) / 10,
        carbsPer100g: Math.round((recipe.totalCarbsG / base) * 10) / 10,
        fatPer100g: Math.round((recipe.totalFatG / base) * 10) / 10,
        fiberPer100g: Math.round((recipe.totalFiberG / base) * 10) / 10,
        sugarPer100g: Math.round((recipe.totalSugarG / base) * 10) / 10,
        sodiumMgPer100g: Math.round(recipe.totalSodiumMg / base),
        defaultServingSize: Math.round(recipe.cookedWeightG / Math.max(1, recipe.servings)),
        servingUnit: 'g',
        gramsPerUnit: 1,
        rawOrCooked: 'cooked',
        dietType: 'non_veg',
        dataSource: 'Custom recipe',
        isCustom: true,
        isRecipe: true,
      };
      updateSection('customFoods', (prev) => [foodItem, ...prev]);
    }
    notify(`Saved recipe "${recipe.name}".`);
  };

  const handleMarkPlanEaten = (item: MealPlanItem) => {
    updateSection('mealPlans', (prev) => prev.map((p) => (p.id === item.id ? { ...p, eaten: true } : p)));
    const f = allFoods.find((x) => x.id === item.sourceId);
    handleSaveFoodLog({
      id: `fl-plan-${Date.now()}`,
      date: item.date,
      time: currentTime,
      mealCategory: item.mealCategory,
      foodId: item.sourceId,
      foodName: item.title,
      category: f?.category ?? 'Custom',
      dietType: f?.dietType ?? 'veg',
      imageUrl: f?.imageUrl,
      quantity: item.quantity,
      unit: item.unit,
      gramsEquivalent: item.gramsEquivalent,
      prepMethod: f?.prepMethod ?? 'raw',
      rawOrCooked: f?.rawOrCooked ?? 'cooked',
      calories: item.calories,
      proteinG: item.proteinG,
      carbsG: item.carbsG,
      fatG: item.fatG,
      fiberG: item.fiberG,
      sugarG: 0,
      sodiumMg: 0,
      createdAt: new Date().toISOString(),
    });
  };

  const handleFullRestore = async (next: FitTrackDB) => {
    setDb(next);
    await cacheStateOffline(next);
    await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    }).catch(() => {});
  };

  const handleResetAll = async () => {
    try {
      const r = await fetch('/api/reset', { method: 'POST' });
      const d = await r.json();
      if (d.state) {
        setDb(d.state);
        await cacheStateOffline(d.state);
        notify('FitTrack reset to default sample profile (backup saved).', 'info');
      }
    } catch {
      notify('Reset requires server connection.', 'error');
    }
  };

  // Loading Skeleton
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0B1120] p-6">
        <div className="max-w-6xl mx-auto space-y-5 animate-pulse">
          <div className="h-10 w-48 rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="h-52 rounded-2xl bg-white dark:bg-[#151E2E]" />
            <div className="h-52 rounded-2xl bg-white dark:bg-[#151E2E]" />
            <div className="h-52 rounded-2xl bg-white dark:bg-[#151E2E]" />
          </div>
          <div className="h-72 rounded-2xl bg-white dark:bg-[#151E2E]" />
        </div>
      </div>
    );
  }

  if (loadError || !db) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] dark:bg-[#0B1120] p-6 text-center">
        <div className="max-w-md rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-8 space-y-3">
          <h1 className="text-lg font-semibold">Unable to Load FitTrack</h1>
          <p className="text-sm text-[#64748B]">{loadError || 'No database available.'}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-lg bg-[#16A34A] text-white text-sm font-medium"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      selectedDate={selectedDate}
      onDateChange={setSelectedDate}
      today={today}
      dateFormat={db.settings.dateFormat}
      profile={db.profile}
      resolvedTheme={resolvedTheme}
      onToggleTheme={() =>
        updateSection('settings', (prev) => ({
          ...prev,
          theme: resolvedTheme === 'dark' ? 'light' : 'dark',
        }))
      }
      sidebarCollapsed={db.settings.sidebarCollapsed}
      onToggleSidebar={() =>
        updateSection('settings', (prev) => ({
          ...prev,
          sidebarCollapsed: !prev.sidebarCollapsed,
        }))
      }
      compactMode={db.settings.compactMode}
      isOnline={isOnline}
      onQuickAdd={(tab = 'food') => {
        setQuickAddTab(tab);
        setQuickAddOpen(true);
      }}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
    >
      {activePage === 'dashboard' && (
        <DashboardView
          db={db}
          selectedDate={selectedDate}
          resolvedTheme={resolvedTheme}
          onNavigate={setActivePage}
          onQuickWater={(amt) => handleAddWater(amt, 'water', 'Quick water')}
          onQuickAddFood={() => {
            setQuickAddTab('food');
            setQuickAddOpen(true);
          }}
          onDeleteFoodLog={handleDeleteFoodLog}
          onEditFoodLog={(entry) => {
            setEditingFoodEntry(entry);
            setActivePage('food-log');
          }}
          onToggleHabit={handleToggleHabit}
          onUpdateWidgets={(widgets: DashboardWidgetsConfig) =>
            updateSection('settings', (prev) => ({ ...prev, widgets }))
          }
        />
      )}

      {activePage === 'food-log' && (
        <FoodLogView
          db={db}
          allFoods={allFoods}
          selectedDate={selectedDate}
          currentTime={currentTime}
          editingEntry={editingFoodEntry}
          onStartEdit={setEditingFoodEntry}
          onClearEditing={() => setEditingFoodEntry(null)}
          onSaveEntry={handleSaveFoodLog}
          onDeleteEntry={handleDeleteFoodLog}
          onDuplicateEntry={handleDuplicateFoodLog}
          onCopyFromDate={handleCopyFromDate}
          onApplyTemplate={handleApplyTemplate}
          onToggleFavorite={(foodId) =>
            updateSection('favoriteFoodIds', (prev) =>
              prev.includes(foodId) ? prev.filter((id) => id !== foodId) : [...prev, foodId]
            )
          }
        />
      )}

      {activePage === 'food-database' && (
        <FoodDatabaseView
          db={db}
          allFoods={allFoods}
          initialSearch={globalSearch}
          onToggleFavorite={(foodId) =>
            updateSection('favoriteFoodIds', (prev) =>
              prev.includes(foodId) ? prev.filter((id) => id !== foodId) : [...prev, foodId]
            )
          }
          onAddCustomFood={(food) => {
            updateSection('customFoods', (prev) => [food, ...prev]);
            notify(`Added "${food.name}" to your food database.`);
          }}
          onDeleteCustomFood={(foodId) => {
            updateSection('customFoods', (prev) => prev.filter((f) => f.id !== foodId));
            notify('Custom food removed.', 'info');
          }}
          onSaveRecipe={handleSaveRecipe}
          onDeleteRecipe={(recipeId) => {
            updateSection('recipes', (prev) => prev.filter((r) => r.id !== recipeId));
            notify('Recipe removed.', 'info');
          }}
          onSaveTemplate={(tpl) => {
            updateSection('mealTemplates', (prev) => [tpl, ...prev]);
            notify(`Saved template "${tpl.name}".`);
          }}
          onDeleteTemplate={(id) => {
            updateSection('mealTemplates', (prev) => prev.filter((t) => t.id !== id));
            notify('Template removed.', 'info');
          }}
          onLogFoodQuick={handleQuickLogFood}
          onLogTemplate={handleApplyTemplate}
        />
      )}

      {activePage === 'meal-planner' && (
        <MealPlannerView
          db={db}
          allFoods={allFoods}
          selectedDate={selectedDate}
          onAddPlanItem={(item) => {
            updateSection('mealPlans', (prev) => [...prev, item]);
            notify(`Planned "${item.title}".`);
          }}
          onDeletePlanItem={(id) => updateSection('mealPlans', (prev) => prev.filter((p) => p.id !== id))}
          onMarkPlanEaten={handleMarkPlanEaten}
          onUpdateGrocery={(items: GroceryItem[]) => updateSection('groceryItems', () => items)}
        />
      )}

      {activePage === 'water' && (
        <WaterTrackerView
          db={db}
          selectedDate={selectedDate}
          resolvedTheme={resolvedTheme}
          onAddWater={handleAddWater}
          onDeleteWater={handleDeleteWater}
          onUpdateTarget={(waterMl) => {
            updateSection('goals', (prev) => ({ ...prev, waterMl }));
            notify(`Water target updated to ${waterMl} ml.`);
          }}
        />
      )}

      {activePage === 'workouts' && (
        <WorkoutTrackerView
          db={db}
          selectedDate={selectedDate}
          onSaveWorkout={(workout: WorkoutLog) => {
            updateSection('workouts', (prev) => {
              const exists = prev.some((w) => w.date === workout.date);
              return exists ? prev.map((w) => (w.date === workout.date ? workout : w)) : [...prev, workout];
            });
            notify(`Saved workout: ${workout.title}`);
          }}
          onDeleteWorkout={(id) => {
            updateSection('workouts', (prev) => prev.filter((w) => w.id !== id));
            notify('Workout deleted.', 'info');
          }}
        />
      )}

      {activePage === 'weight' && (
        <WeightTrackerView
          db={db}
          selectedDate={selectedDate}
          resolvedTheme={resolvedTheme}
          onAddWeight={handleAddWeight}
          onDeleteWeight={(id) => {
            updateSection('weightLogs', (prev) => prev.filter((w) => w.id !== id));
            notify('Weight entry removed.', 'info');
          }}
          onApplyCalculatedGoals={(partialGoals: Partial<NutritionGoals>, weeklyRate: number) => {
            updateSection('goals', (prev) => ({ ...prev, ...partialGoals }));
            updateSection('profile', (prev) => ({ ...prev, weeklyLossRateKg: weeklyRate }));
            notify('Updated daily targets from Mifflin–St Jeor calculation.');
          }}
        />
      )}

      {activePage === 'measurements' && (
        <MeasurementsView
          db={db}
          selectedDate={selectedDate}
          resolvedTheme={resolvedTheme}
          onAddMeasurement={(m: BodyMeasurement) => {
            updateSection('measurements', (prev) => [...prev, m]);
            notify('Body measurements saved.');
          }}
          onDeleteMeasurement={(id) => updateSection('measurements', (prev) => prev.filter((m) => m.id !== id))}
          onAddPhoto={(photo: ProgressPhoto) => {
            updateSection('progressPhotos', (prev) => [...prev, photo]);
            notify('Progress photo saved locally.');
          }}
          onDeletePhoto={(id) => updateSection('progressPhotos', (prev) => prev.filter((p) => p.id !== id))}
        />
      )}

      {activePage === 'habits' && (
        <HabitsView
          db={db}
          selectedDate={selectedDate}
          onToggleHabit={handleToggleHabit}
          onAddHabit={(habit: Habit) => {
            updateSection('habits', (prev) => [...prev, habit]);
            notify(`Added habit "${habit.title}".`);
          }}
          onDeleteHabit={(id) => updateSection('habits', (prev) => prev.filter((h) => h.id !== id))}
        />
      )}

      {activePage === 'recovery' && (
        <RecoveryView
          db={db}
          selectedDate={selectedDate}
          resolvedTheme={resolvedTheme}
          onSaveSleep={(log: SleepLog) => {
            updateSection('sleepLogs', (prev) => {
              const exists = prev.some((s) => s.date === log.date);
              return exists ? prev.map((s) => (s.date === log.date ? log : s)) : [...prev, log];
            });
            notify(`Sleep logged: ${log.durationHours.toFixed(1)} hrs.`);
          }}
          onSaveSteps={(log: StepLog) => {
            updateSection('stepLogs', (prev) => {
              const exists = prev.some((s) => s.date === log.date);
              return exists ? prev.map((s) => (s.date === log.date ? log : s)) : [...prev, log];
            });
            notify(`Steps updated: ${log.steps.toLocaleString()}.`);
          }}
        />
      )}

      {activePage === 'analytics' && (
        <AnalyticsView db={db} selectedDate={selectedDate} resolvedTheme={resolvedTheme} />
      )}

      {activePage === 'assistant' && (
        <AssistantView
          db={db}
          selectedDate={selectedDate}
          currentTime={currentTime}
          onLogDetectedFood={handleSaveFoodLog}
          onSaveAIRecipe={(recipe) => handleSaveRecipe(recipe, true)}
        />
      )}

      {activePage === 'reports' && <ReportsView db={db} selectedDate={selectedDate} />}

      {activePage === 'settings' && (
        <SettingsView
          db={db}
          onUpdateProfile={(profile: UserProfile) => updateSection('profile', () => profile)}
          onUpdateGoals={(goals: NutritionGoals) => updateSection('goals', () => goals)}
          onUpdateSettings={(settings: AppSettings) => updateSection('settings', () => settings)}
          onRestoreState={handleFullRestore}
          onResetAll={handleResetAll}
          onNotify={notify}
        />
      )}

      <QuickAddModal
        open={quickAddOpen}
        initialTab={quickAddTab}
        selectedDate={selectedDate}
        currentTime={currentTime}
        allFoods={allFoods}
        onClose={() => setQuickAddOpen(false)}
        onAddFood={handleSaveFoodLog}
        onAddWater={handleAddWater}
        onAddWeight={handleAddWeight}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </Layout>
  );
}
