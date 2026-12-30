import React, { useMemo, useState } from 'react';
import {
  Check,
  Droplets,
  Dumbbell,
  Edit3,
  Footprints,
  Moon,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type {
  DashboardWidgetsConfig,
  FitTrackDB,
  FoodLogEntry,
  MealCategory,
  PageId,
} from '../types/fittrack';
import { addDays } from '../utils/date';
import { computeWeightStats, sumFoodLogs } from '../utils/nutrition';
import { ChartCanvas } from '../components/ChartCanvas';
import { FoodImage } from '../components/FoodImage';
import { ProgressRing } from '../components/ProgressRing';

const MEAL_ORDER: Array<{ key: MealCategory; label: string }> = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'pre_workout', label: 'Pre-workout' },
  { key: 'post_workout', label: 'Post-workout' },
  { key: 'evening_snack', label: 'Evening snack' },
  { key: 'dinner', label: 'Dinner' },
];

interface DashboardViewProps {
  db: FitTrackDB;
  selectedDate: string;
  resolvedTheme: 'light' | 'dark';
  onNavigate: (page: PageId) => void;
  onQuickWater: (amountMl: number) => void;
  onQuickAddFood: () => void;
  onDeleteFoodLog: (entry: FoodLogEntry) => void;
  onEditFoodLog: (entry: FoodLogEntry) => void;
  onToggleHabit: (habitId: string) => void;
  onUpdateWidgets: (widgets: DashboardWidgetsConfig) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  selectedDate,
  resolvedTheme,
  onNavigate,
  onQuickWater,
  onQuickAddFood,
  onDeleteFoodLog,
  onEditFoodLog,
  onToggleHabit,
  onUpdateWidgets,
}) => {
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [customWater, setCustomWater] = useState('');
  const [showCustomWater, setShowCustomWater] = useState(false);

  const w = db.settings.widgets;
  const isDark = resolvedTheme === 'dark';

  const dayFoods = useMemo(
    () => db.foodLogs.filter((f) => f.date === selectedDate),
    [db.foodLogs, selectedDate]
  );
  const dayMacros = useMemo(() => sumFoodLogs(dayFoods), [dayFoods]);
  const calRemaining = db.goals.calories - dayMacros.calories;
  const calPct = db.goals.calories > 0 ? Math.round((dayMacros.calories / db.goals.calories) * 100) : 0;

  const dayWaterLogs = useMemo(
    () => db.waterLogs.filter((wl) => wl.date === selectedDate),
    [db.waterLogs, selectedDate]
  );
  const waterMl = dayWaterLogs.reduce((s, x) => s + x.amountMl, 0);
  const waterRemaining = Math.max(0, db.goals.waterMl - waterMl);
  const waterPct = db.goals.waterMl > 0 ? Math.round((waterMl / db.goals.waterMl) * 100) : 0;

  const weightStats = useMemo(
    () => computeWeightStats(db.weightLogs, db.profile.startingWeightKg, db.profile.targetWeightKg),
    [db.weightLogs, db.profile.startingWeightKg, db.profile.targetWeightKg]
  );

  const dayWorkout = db.workouts.find((wo) => wo.date === selectedDate);
  const daySteps = db.stepLogs.find((st) => st.date === selectedDate)?.steps ?? 0;
  const daySleep = db.sleepLogs.find((sl) => sl.date === selectedDate)?.durationHours ?? 0;

  const activeHabits = db.habits.filter((h) => h.isActive);
  const completedHabitIds = useMemo(
    () =>
      new Set(
        db.habitLogs
          .filter((hl) => hl.date === selectedDate && hl.completed)
          .map((hl) => hl.habitId)
      ),
    [db.habitLogs, selectedDate]
  );
  const habitPct =
    activeHabits.length > 0 ? Math.round((completedHabitIds.size / activeHabits.length) * 100) : 0;

  // Weekly calorie average & streak
  const last7Dates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(selectedDate, i - 6)),
    [selectedDate]
  );
  const last7Calories = useMemo(
    () =>
      last7Dates.map((d) =>
        Math.round(db.foodLogs.filter((f) => f.date === d).reduce((s, f) => s + f.calories, 0))
      ),
    [db.foodLogs, last7Dates]
  );
  const weeklyCalAvg = Math.round(
    last7Calories.filter((c) => c > 0).reduce((s, c, _, arr) => s + c / arr.length, 0)
  );

  const streakDays = useMemo(() => {
    let streak = 0;
    for (let i = 0; i < 30; i++) {
      const d = addDays(selectedDate, -i);
      const hasLog = db.foodLogs.some((f) => f.date === d);
      if (hasLog) streak++;
      else break;
    }
    return streak;
  }, [db.foodLogs, selectedDate]);

  // Chart data
  const textColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';

  const calorieChartData = useMemo(
    () => ({
      labels: last7Dates.map((d) => d.slice(5)),
      datasets: [
        {
          label: 'Consumed',
          data: last7Calories,
          backgroundColor: isDark ? 'rgba(34,197,94,0.75)' : 'rgba(22,163,74,0.82)',
          borderRadius: 6,
          barThickness: 22,
        },
        {
          label: 'Target',
          data: last7Dates.map(() => db.goals.calories),
          type: 'line' as const,
          borderColor: isDark ? '#38BDF8' : '#0EA5E9',
          borderDash: [5, 5],
          borderWidth: 2,
          pointRadius: 0,
          fill: false,
        },
      ],
    }),
    [last7Dates, last7Calories, db.goals.calories, isDark]
  );

  const calorieChartOptions = useMemo(
    () => ({
      plugins: {
        legend: { display: false },
        tooltip: {
          mode: 'index' as const,
          intersect: false,
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: textColor, font: { size: 11 } } },
        y: {
          beginAtZero: true,
          grid: { color: gridColor },
          ticks: { color: textColor, font: { size: 11 } },
        },
      },
    }),
    [textColor, gridColor]
  );

  const weightChartData = useMemo(() => {
    const recent = [...db.weightLogs]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);
    return {
      labels: recent.map((l) => l.date.slice(5)),
      datasets: [
        {
          label: 'Weight (kg)',
          data: recent.map((l) => l.weightKg),
          borderColor: isDark ? '#38BDF8' : '#0EA5E9',
          backgroundColor: isDark ? 'rgba(56,189,248,0.12)' : 'rgba(14,165,233,0.10)',
          fill: true,
          tension: 0.35,
          pointRadius: 3,
          borderWidth: 2,
        },
      ],
    };
  }, [db.weightLogs, isDark]);

  const weightChartOptions = useMemo(
    () => ({
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: textColor, font: { size: 10 }, maxTicksLimit: 6 } },
        y: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 10 } } },
      },
    }),
    [textColor, gridColor]
  );

  const handleCustomWaterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ml = Number(customWater);
    if (Number.isFinite(ml) && ml > 0 && ml <= 4000) {
      onQuickWater(ml);
      setCustomWater('');
      setShowCustomWater(false);
    }
  };

  const widgetLabels: Array<{ key: keyof DashboardWidgetsConfig; label: string }> = [
    { key: 'calories', label: 'Daily Calories Ring' },
    { key: 'macros', label: 'Macronutrient Progress' },
    { key: 'water', label: 'Water Intake Card' },
    { key: 'weight', label: 'Weight Progress Card' },
    { key: 'meals', label: "Today's Meals" },
    { key: 'habits', label: 'Daily Habits' },
    { key: 'workout', label: 'Workout Status' },
    { key: 'steps', label: 'Daily Steps' },
    { key: 'sleep', label: 'Sleep Duration' },
    { key: 'weeklyAverage', label: 'Weekly Calorie Trend' },
    { key: 'streak', label: 'Consistency Streak' },
  ];

  const cardCls =
    'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      {/* Top Row: subtle context + customize button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#172033] dark:text-[#F8FAFC]">
            Daily Overview
          </h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            {db.profile.primaryGoal}
            <span aria-hidden="true" className="mx-2">·</span>
            Target {db.goals.calories.toLocaleString()} kcal
            <span aria-hidden="true" className="mx-2">·</span>
            Protein {db.goals.proteinG} g
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCustomizeOpen(true)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#293548] bg-white dark:bg-[#151E2E] text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#172033] dark:hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Customize Widgets
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-5 items-stretch">
        {/* Daily Calories Card (Focal Anchor) */}
        {w.calories && (
          <section className={`${cardCls} xl:col-span-5 flex flex-col justify-between`}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#172033] dark:text-[#F8FAFC]">Daily Calories</h2>
              <button
                type="button"
                onClick={onQuickAddFood}
                className="text-xs font-medium text-[#16A34A] dark:text-[#22C55E] hover:underline"
              >
                + Log Food
              </button>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-6 my-auto">
              <ProgressRing
                size={156}
                strokeWidth={13}
                percent={calPct}
                color={calRemaining < 0 ? '#F59E0B' : isDark ? '#22C55E' : '#16A34A'}
                ariaLabel={`Calorie progress ${calPct}%`}
              >
                <span className="text-2xl font-bold font-mono-num text-[#172033] dark:text-[#F8FAFC]">
                  {Math.abs(calRemaining).toLocaleString()}
                </span>
                <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                  {calRemaining >= 0 ? 'kcal remaining' : 'kcal over target'}
                </span>
              </ProgressRing>

              <div className="flex-1 w-full space-y-3">
                <div className="flex items-baseline justify-between border-b border-[#E2E8F0] dark:border-[#293548] pb-2">
                  <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Daily target</span>
                  <span className="text-sm font-semibold font-mono-num">
                    {db.goals.calories.toLocaleString()} kcal
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-b border-[#E2E8F0] dark:border-[#293548] pb-2">
                  <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Consumed</span>
                  <span className="text-sm font-semibold font-mono-num text-[#16A34A] dark:text-[#22C55E]">
                    {dayMacros.calories.toLocaleString()} kcal
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Progress</span>
                  <span className="text-sm font-semibold font-mono-num">{calPct}%</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Macronutrients Card */}
        {w.macros && (
          <section className={`${cardCls} xl:col-span-4 flex flex-col justify-between`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-[#172033] dark:text-[#F8FAFC]">Macronutrients</h2>
              <button
                type="button"
                onClick={() => onNavigate('food-log')}
                className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#172033] dark:hover:text-[#F8FAFC]"
              >
                Details
              </button>
            </div>
            <div className="space-y-4 my-auto">
              {[
                { label: 'Protein', consumed: dayMacros.proteinG, target: db.goals.proteinG, color: 'bg-[#16A34A] dark:bg-[#22C55E]' },
                { label: 'Carbohydrates', consumed: dayMacros.carbsG, target: db.goals.carbsG, color: 'bg-[#0EA5E9] dark:bg-[#38BDF8]' },
                { label: 'Fat', consumed: dayMacros.fatG, target: db.goals.fatG, color: 'bg-[#F59E0B]' },
                { label: 'Dietary fiber', consumed: dayMacros.fiberG, target: db.goals.fiberG, color: 'bg-emerald-700 dark:bg-emerald-400' },
              ].map((m) => {
                const pct = m.target > 0 ? Math.min(100, Math.round((m.consumed / m.target) * 100)) : 0;
                const rem = Math.max(0, Math.round((m.target - m.consumed) * 10) / 10);
                return (
                  <div key={m.label}>
                    <div className="flex items-baseline justify-between text-xs mb-1.5">
                      <span className="font-medium text-[#172033] dark:text-[#F8FAFC]">{m.label}</span>
                      <span className="font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                        <strong className="text-[#172033] dark:text-[#F8FAFC]">{m.consumed}</strong> / {m.target} g · {rem} g left
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${m.color} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Water Intake Card */}
        {w.water && (
          <section className={`${cardCls} xl:col-span-3 flex flex-col justify-between`}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#172033] dark:text-[#F8FAFC]">Water Intake</h2>
              <button
                type="button"
                onClick={() => onNavigate('water')}
                className="text-xs font-medium text-[#0EA5E9] dark:text-[#38BDF8] hover:underline"
              >
                Log
              </button>
            </div>
            <div className="my-auto">
              <div className="flex items-baseline gap-1.5 font-mono-num">
                <span className="text-2xl font-bold text-[#172033] dark:text-[#F8FAFC]">
                  {(waterMl / 1000).toFixed(2)}
                </span>
                <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  / {(db.goals.waterMl / 1000).toFixed(1)} L
                </span>
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 tabular-nums">
                {waterRemaining > 0 ? `${waterRemaining} ml remaining · ${waterPct}%` : `Target reached · ${waterPct}%`}
              </p>
              <div className="mt-3 h-2.5 rounded-full bg-sky-100 dark:bg-sky-950/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0EA5E9] dark:bg-[#38BDF8] transition-all duration-500"
                  style={{ width: `${Math.min(100, waterPct)}%` }}
                />
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                {[250, 500, 750, 1000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => onQuickWater(amt)}
                    className="py-1.5 px-2 rounded-lg border border-[#E2E8F0] dark:border-[#293548] text-xs font-medium font-mono-num text-[#172033] dark:text-[#F8FAFC] hover:border-[#0EA5E9] hover:text-[#0EA5E9] dark:hover:text-[#38BDF8] transition-colors"
                  >
                    +{amt >= 1000 ? '1 L' : `${amt} ml`}
                  </button>
                ))}
              </div>
              {showCustomWater ? (
                <form onSubmit={handleCustomWaterSubmit} className="flex gap-1.5">
                  <input
                    type="number"
                    min="1"
                    max="4000"
                    placeholder="ml"
                    value={customWater}
                    onChange={(e) => setCustomWater(e.target.value)}
                    className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded-lg bg-[#0EA5E9] text-white text-xs font-medium"
                  >
                    Add
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCustomWater(true)}
                  className="w-full py-1 text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#0EA5E9] transition-colors"
                >
                  + Custom quantity
                </button>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Quick Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {w.steps && (
          <button
            type="button"
            onClick={() => onNavigate('recovery')}
            className={`${cardCls} text-left hover:border-emerald-300 dark:hover:border-emerald-800 transition-colors`}
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] text-xs mb-2">
              <span>Daily steps</span>
              <Footprints className="w-4 h-4 text-[#16A34A] dark:text-[#22C55E]" />
            </div>
            <div className="text-xl font-bold font-mono-num">{daySteps.toLocaleString()}</div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1 tabular-nums">
              Target {db.goals.steps.toLocaleString()} · {(daySteps * 0.00078).toFixed(1)} km est.
            </div>
          </button>
        )}
        {w.workout && (
          <button
            type="button"
            onClick={() => onNavigate('workouts')}
            className={`${cardCls} text-left hover:border-sky-300 dark:hover:border-sky-800 transition-colors`}
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] text-xs mb-2">
              <span>Workout status</span>
              <Dumbbell className="w-4 h-4 text-[#0EA5E9] dark:text-[#38BDF8]" />
            </div>
            <div className="text-base font-bold truncate">
              {dayWorkout ? (dayWorkout.isRestDay ? 'Active Rest' : 'Completed') : 'Not logged'}
            </div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1 truncate">
              {dayWorkout ? `${dayWorkout.title.replace(/\s*\(.*?\)\s*/, '')} · ${dayWorkout.durationMin} min` : '6 days/wk plan'}
            </div>
          </button>
        )}
        {w.sleep && (
          <button
            type="button"
            onClick={() => onNavigate('recovery')}
            className={`${cardCls} text-left hover:border-amber-300 dark:hover:border-amber-800 transition-colors`}
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] text-xs mb-2">
              <span>Sleep duration</span>
              <Moon className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <div className="text-xl font-bold font-mono-num">
              {daySleep > 0 ? `${daySleep.toFixed(1)} h` : '—'}
            </div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
              Target {db.goals.sleepHours} h / night
            </div>
          </button>
        )}
        {w.streak && (
          <button
            type="button"
            onClick={() => onNavigate('habits')}
            className={`${cardCls} text-left hover:border-emerald-300 dark:hover:border-emerald-800 transition-colors`}
          >
            <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8] text-xs mb-2">
              <span>Consistency streak</span>
              <Droplets className="w-4 h-4 text-[#16A34A] dark:text-[#22C55E]" />
            </div>
            <div className="text-xl font-bold font-mono-num">{streakDays} days</div>
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1 tabular-nums">
              Habits {completedHabitIds.size}/{activeHabits.length} · {habitPct}%
            </div>
          </button>
        )}
      </div>

      {/* Trends Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {w.weeklyAverage && (
          <section className={`${cardCls} lg:col-span-7 flex flex-col`}>
            <div className="flex items-baseline justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#172033] dark:text-[#F8FAFC]">
                  7-Day Calorie Trend
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 tabular-nums">
                  Avg {weeklyCalAvg.toLocaleString()} kcal/day vs {db.goals.calories.toLocaleString()} target
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs font-medium text-[#16A34A] dark:text-[#22C55E] hover:underline whitespace-nowrap"
              >
                Full Analytics
              </button>
            </div>
            <div className="mt-auto">
              <ChartCanvas type="bar" data={calorieChartData as any} options={calorieChartOptions} height={220} />
            </div>
          </section>
        )}

        {w.weight && (
          <section className={`${cardCls} lg:col-span-5 flex flex-col`}>
            <div className="flex items-baseline justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#172033] dark:text-[#F8FAFC]">Weight Progress</h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 tabular-nums">
                  {weightStats.starting} kg → <strong className="text-[#172033] dark:text-[#F8FAFC]">{weightStats.current} kg</strong> (Goal {weightStats.target} kg)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('weight')}
                className="text-xs font-medium text-[#0EA5E9] dark:text-[#38BDF8] hover:underline whitespace-nowrap"
              >
                Log Weight
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 py-2 mb-2 border-y border-[#E2E8F0] dark:border-[#293548] text-xs">
              <div>
                <div className="text-[#64748B] dark:text-[#94A3B8]">Total lost</div>
                <div className="font-semibold font-mono-num text-[#16A34A] dark:text-[#22C55E] mt-0.5">
                  {weightStats.totalLost.toFixed(1)} kg
                </div>
              </div>
              <div>
                <div className="text-[#64748B] dark:text-[#94A3B8]">Weekly trend</div>
                <div className="font-semibold font-mono-num mt-0.5">
                  {weightStats.weeklyChange > 0 ? '+' : ''}
                  {weightStats.weeklyChange.toFixed(1)} kg
                </div>
              </div>
              <div>
                <div className="text-[#64748B] dark:text-[#94A3B8]">% Lost</div>
                <div className="font-semibold font-mono-num mt-0.5">{weightStats.pctLost}%</div>
              </div>
            </div>
            <div className="mt-auto">
              <ChartCanvas type="line" data={weightChartData} options={weightChartOptions} height={165} />
            </div>
          </section>
        )}
      </div>

      {/* Bottom Row: Today's Meals + Daily Habits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {w.meals && (
          <section className={`${cardCls} lg:col-span-8`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#172033] dark:text-[#F8FAFC]">Today's Meals</h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 tabular-nums">
                  {dayFoods.length} items logged · {dayMacros.calories.toLocaleString()} kcal total
                </p>
              </div>
              <button
                type="button"
                onClick={onQuickAddFood}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A] dark:text-[#22C55E] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Food
              </button>
            </div>

            {dayFoods.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                <p>No meals logged for this date yet.</p>
                <button
                  type="button"
                  onClick={onQuickAddFood}
                  className="mt-3 px-4 py-2 rounded-lg bg-[#16A34A] text-white text-xs font-medium hover:bg-[#15803D]"
                >
                  Log Your First Meal
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {MEAL_ORDER.map((group) => {
                  const items = dayFoods.filter((f) => f.mealCategory === group.key);
                  if (items.length === 0) return null;
                  const groupKcal = Math.round(items.reduce((s, i) => s + i.calories, 0));
                  return (
                    <div key={group.key}>
                      <div className="flex items-baseline justify-between pb-1.5 mb-2 border-b border-[#E2E8F0] dark:border-[#293548]">
                        <h3 className="text-xs font-semibold text-[#172033] dark:text-[#F8FAFC]">
                          {group.label}
                        </h3>
                        <span className="text-xs font-mono-num text-[#64748B] dark:text-[#94A3B8]">
                          {groupKcal} kcal
                        </span>
                      </div>
                      <ul className="divide-y divide-[#E2E8F0]/60 dark:divide-[#293548]/60">
                        {items.map((item) => (
                          <li key={item.id} className="py-2.5 flex items-center gap-3">
                            <FoodImage
                              src={item.photoUrl || item.imageUrl}
                              alt={item.foodName}
                              category={item.category}
                              className="w-11 h-11 rounded-xl"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium text-[#172033] dark:text-[#F8FAFC] truncate">
                                {item.foodName}
                              </div>
                              <div className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums truncate">
                                {item.quantity} {item.unit} · P {item.proteinG}g · C {item.carbsG}g · F {item.fatG}g
                              </div>
                            </div>
                            <div className="text-right shrink-0 mr-1">
                              <div className="text-sm font-semibold font-mono-num">{item.calories}</div>
                              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">kcal</div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-label={`Edit ${item.foodName}`}
                                onClick={() => onEditFoodLog(item)}
                                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#172033] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${item.foodName}`}
                                onClick={() => onDeleteFoodLog(item)}
                                className="p-1.5 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {w.habits && (
          <section className={`${cardCls} lg:col-span-4`}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#172033] dark:text-[#F8FAFC]">Daily Habits</h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  {completedHabitIds.size} of {activeHabits.length} done ({habitPct}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="text-xs font-medium text-[#16A34A] dark:text-[#22C55E] hover:underline"
              >
                Manage
              </button>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-3">
              <div
                className="h-full rounded-full bg-[#16A34A] dark:bg-[#22C55E] transition-all duration-500"
                style={{ width: `${habitPct}%` }}
              />
            </div>
            <ul className="divide-y divide-[#E2E8F0]/60 dark:divide-[#293548]/60">
              {activeHabits.map((habit) => {
                const checked = completedHabitIds.has(habit.id);
                return (
                  <li key={habit.id}>
                    <button
                      type="button"
                      onClick={() => onToggleHabit(habit.id)}
                      className="w-full py-2.5 flex items-center gap-3 text-left text-sm hover:opacity-85 transition-opacity"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          checked
                            ? 'bg-[#16A34A] dark:bg-[#22C55E] border-[#16A34A] dark:border-[#22C55E] text-white dark:text-slate-950'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </span>
                      <span
                        className={`text-[13px] ${
                          checked ? 'line-through text-[#64748B] dark:text-[#94A3B8]' : 'text-[#172033] dark:text-[#F8FAFC]'
                        }`}
                      >
                        {habit.title}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      {/* Customize Widgets Modal */}
      {customizeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customize-widgets-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-6 shadow-xl">
            <h3 id="customize-widgets-title" className="text-base font-semibold">
              Customize Dashboard Widgets
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 mb-4">
              Choose which cards appear on your main overview.
            </p>
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {widgetLabels.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-sm"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={w[item.key]}
                    onChange={(e) => onUpdateWidgets({ ...w, [item.key]: e.target.checked })}
                    className="w-4 h-4 accent-[#16A34A]"
                  />
                </label>
              ))}
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setCustomizeOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-sm font-medium"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
