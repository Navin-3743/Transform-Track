import React, { useMemo, useState } from 'react';
import { Calculator, Trash2 } from 'lucide-react';
import type { FitTrackDB, NutritionGoals, UserProfile, WeightLog } from '../types/fittrack';
import { addDays } from '../utils/date';
import {
  calculateBMI,
  calculateMifflinTargets,
  computeWeightStats,
} from '../utils/nutrition';
import { ChartCanvas } from '../components/ChartCanvas';

interface WeightTrackerViewProps {
  db: FitTrackDB;
  selectedDate: string;
  resolvedTheme: 'light' | 'dark';
  onAddWeight: (weightKg: number, notes?: string) => void;
  onDeleteWeight: (id: string) => void;
  onApplyCalculatedGoals: (goals: Partial<NutritionGoals>, weeklyRate: number) => void;
}

type RangeKey = '7d' | '30d' | '90d' | '6m' | '1y' | 'all';

export const WeightTrackerView: React.FC<WeightTrackerViewProps> = ({
  db,
  selectedDate,
  resolvedTheme,
  onAddWeight,
  onDeleteWeight,
  onApplyCalculatedGoals,
}) => {
  const [weightInput, setWeightInput] = useState(String(db.profile.currentWeightKg));
  const [notes, setNotes] = useState('');
  const [range, setRange] = useState<RangeKey>('30d');
  const [error, setError] = useState('');

  // Mifflin-St Jeor interactive calculator state
  const [calcAge, setCalcAge] = useState(String(db.profile.age));
  const [calcHeight, setCalcHeight] = useState(String(db.profile.heightCm));
  const [calcWeight, setCalcWeight] = useState(String(db.profile.currentWeightKg));
  const [calcGender, setCalcGender] = useState<UserProfile['gender']>(db.profile.gender);
  const [calcActivity, setCalcActivity] = useState<UserProfile['outsideGymActivity']>(db.profile.outsideGymActivity);
  const [calcDays, setCalcDays] = useState(String(db.profile.workoutDaysPerWeek));
  const [calcRate, setCalcRate] = useState(String(db.profile.weeklyLossRateKg));

  const isDark = resolvedTheme === 'dark';

  const stats = useMemo(
    () => computeWeightStats(db.weightLogs, db.profile.startingWeightKg, db.profile.targetWeightKg),
    [db.weightLogs, db.profile.startingWeightKg, db.profile.targetWeightKg]
  );
  const bmi = useMemo(
    () => calculateBMI(stats.current, db.profile.heightCm),
    [stats.current, db.profile.heightCm]
  );

  const calcResult = useMemo(
    () =>
      calculateMifflinTargets({
        age: Number(calcAge),
        gender: calcGender,
        heightCm: Number(calcHeight),
        weightKg: Number(calcWeight),
        outsideGymActivity: calcActivity,
        workoutDaysPerWeek: Number(calcDays),
        weeklyLossRateKg: Number(calcRate),
        goalWeightKg: db.profile.targetWeightKg,
      }),
    [calcAge, calcGender, calcHeight, calcWeight, calcActivity, calcDays, calcRate, db.profile.targetWeightKg]
  );

  const filteredLogs = useMemo(() => {
    const sorted = [...db.weightLogs].sort((a, b) => a.date.localeCompare(b.date));
    if (range === 'all') return sorted;
    const daysMap: Record<Exclude<RangeKey, 'all'>, number> = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      '6m': 180,
      '1y': 365,
    };
    const cutoff = addDays(selectedDate, -daysMap[range]);
    return sorted.filter((l) => l.date >= cutoff);
  }, [db.weightLogs, range, selectedDate]);

  // 7-day moving average line
  const movingAvg = useMemo(() => {
    return filteredLogs.map((_, idx) => {
      const slice = filteredLogs.slice(Math.max(0, idx - 6), idx + 1);
      return Math.round((slice.reduce((s, x) => s + x.weightKg, 0) / slice.length) * 100) / 100;
    });
  }, [filteredLogs]);

  const chartData = useMemo(
    () => ({
      labels: filteredLogs.map((l) => l.date.slice(5)),
      datasets: [
        {
          label: 'Scale weight (kg)',
          data: filteredLogs.map((l) => l.weightKg),
          borderColor: isDark ? 'rgba(148,163,184,0.5)' : 'rgba(100,116,139,0.45)',
          pointRadius: 3,
          borderWidth: 1.5,
          tension: 0.25,
        },
        {
          label: '7-day average (kg)',
          data: movingAvg,
          borderColor: isDark ? '#22C55E' : '#16A34A',
          backgroundColor: isDark ? 'rgba(34,197,94,0.12)' : 'rgba(22,163,74,0.10)',
          fill: true,
          pointRadius: 0,
          borderWidth: 2.5,
          tension: 0.35,
        },
      ],
    }),
    [filteredLogs, movingAvg, isDark]
  );

  const chartOptions = useMemo(
    () => ({
      plugins: { legend: { display: true, labels: { color: isDark ? '#94A3B8' : '#64748B', boxWidth: 12 } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: isDark ? '#94A3B8' : '#64748B' } },
        y: { grid: { color: isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)' }, ticks: { color: isDark ? '#94A3B8' : '#64748B' } },
      },
    }),
    [isDark]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const kg = Number(weightInput);
    if (!Number.isFinite(kg) || kg < 25 || kg > 350) {
      setError('Enter a valid weight between 25 and 350 kg.');
      return;
    }
    setError('');
    onAddWeight(Math.round(kg * 10) / 10, notes.trim() || undefined);
    setNotes('');
  };

  const milestones = [5, 10, 15, 20, 25, 30, 40].map((loss) => ({
    loss,
    weight: Math.round((stats.starting - loss) * 10) / 10,
    reached: stats.totalLost >= loss,
  }));

  const cardCls = 'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold tracking-tight">Weight Tracker & Calorie Calculator</h1>
        <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
          7-day average smooths out daily water-weight fluctuations.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className={cardCls}><div className="text-xs text-[#64748B]">Current</div><div className="text-2xl font-bold font-mono-num mt-1">{stats.current} kg</div></div>
        <div className={cardCls}><div className="text-xs text-[#64748B]">Total Lost</div><div className="text-2xl font-bold font-mono-num text-[#16A34A] dark:text-[#22C55E] mt-1">{stats.totalLost} kg</div></div>
        <div className={cardCls}><div className="text-xs text-[#64748B]">Weekly Avg</div><div className="text-2xl font-bold font-mono-num mt-1">{stats.weeklyAvg} kg</div></div>
        <div className={cardCls}><div className="text-xs text-[#64748B]">BMI</div><div className="text-2xl font-bold font-mono-num mt-1">{bmi.value}</div><div className="text-[11px] text-[#64748B]">{bmi.category}</div></div>
        <div className={cardCls}><div className="text-xs text-[#64748B]">Est. Timeline</div><div className="text-2xl font-bold font-mono-num mt-1">{stats.estimatedWeeksToGoal ?? '—'} wks</div><div className="text-[11px] text-[#64748B]">Goal {stats.target} kg</div></div>
      </div>

      {/* Log + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className={`${cardCls} lg:col-span-4 space-y-4`}>
          <h2 className="text-sm font-semibold">Log Weight for {selectedDate}</h2>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <form onSubmit={handleAdd} className="space-y-3">
            <input type="number" step="0.1" min="25" max="350" value={weightInput} onChange={(e) => setWeightInput(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-base font-mono-num" />
            <input type="text" placeholder="Notes (e.g. fasted morning)" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-sm font-semibold">Save Weight</button>
          </form>

          <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#293548]">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-[#64748B]">Goal progress</span>
              <span className="font-mono-num font-semibold">{stats.goalProgressPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full rounded-full bg-[#16A34A] dark:bg-[#22C55E]" style={{ width: `${stats.goalProgressPct}%` }} />
            </div>
            <div className="mt-4 space-y-1.5 text-xs">
              <div className="font-medium">Milestones</div>
              <div className="grid grid-cols-2 gap-1.5">
                {milestones.map((m) => (
                  <div key={m.loss} className={`py-1.5 px-2 rounded-lg border text-[11px] font-mono-num ${m.reached ? 'border-[#16A34A] bg-emerald-50 dark:bg-emerald-500/15 text-[#16A34A] dark:text-[#22C55E]' : 'border-[#E2E8F0] dark:border-[#293548] text-[#64748B]'}`}>
                    -{m.loss} kg ({m.weight})
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className={`${cardCls} lg:col-span-8 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Weight Trend</h2>
            <div className="flex gap-1">
              {(['7d', '30d', '90d', '6m', '1y', 'all'] as const).map((r) => (
                <button key={r} type="button" onClick={() => setRange(r)} className={`px-2.5 py-1 rounded text-xs font-medium uppercase ${range === r ? 'bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120]' : 'text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                  {r}
                </button>
              ))}
            </div>
          </div>
          <ChartCanvas type="line" data={chartData} options={chartOptions} height={270} />

          <div className="max-h-48 overflow-y-auto border-t border-[#E2E8F0] dark:border-[#293548] pt-3">
            <ul className="divide-y divide-[#E2E8F0]/70 dark:divide-[#293548]/70 text-xs">
              {[...db.weightLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15).map((l: WeightLog) => (
                <li key={l.id} className="py-2 flex items-center justify-between">
                  <div>
                    <span className="font-mono-num font-semibold">{l.weightKg} kg</span>
                    <span className="text-[#64748B] ml-2">{l.date}{l.notes ? ` · ${l.notes}` : ''}</span>
                  </div>
                  <button type="button" aria-label={`Delete weight ${l.date}`} onClick={() => onDeleteWeight(l.id)} className="text-[#64748B] hover:text-red-600">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* Personalized Mifflin–St Jeor Calorie Calculator */}
      <section className={`${cardCls} space-y-4`}>
        <div className="flex items-center gap-2">
          <Calculator className="w-5 h-5 text-[#16A34A] dark:text-[#22C55E]" />
          <h2 className="text-base font-semibold">Personalized Calorie Calculator (Mifflin–St Jeor)</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          <div><label className="block text-[11px] text-[#64748B] mb-1">Age</label><input type="number" value={calcAge} onChange={(e) => setCalcAge(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num" /></div>
          <div><label className="block text-[11px] text-[#64748B] mb-1">Sex</label><select value={calcGender} onChange={(e) => setCalcGender(e.target.value as UserProfile['gender'])} className="w-full px-2 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs"><option value="male">Male</option><option value="female">Female</option></select></div>
          <div><label className="block text-[11px] text-[#64748B] mb-1">Height (cm)</label><input type="number" value={calcHeight} onChange={(e) => setCalcHeight(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num" /></div>
          <div><label className="block text-[11px] text-[#64748B] mb-1">Weight (kg)</label><input type="number" step="0.1" value={calcWeight} onChange={(e) => setCalcWeight(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num" /></div>
          <div><label className="block text-[11px] text-[#64748B] mb-1">Daily Life</label><select value={calcActivity} onChange={(e) => setCalcActivity(e.target.value as UserProfile['outsideGymActivity'])} className="w-full px-2 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs"><option value="sedentary">Sedentary</option><option value="lightly_active">Light</option><option value="moderately_active">Moderate</option><option value="very_active">Active</option></select></div>
          <div><label className="block text-[11px] text-[#64748B] mb-1">Workouts/wk</label><input type="number" min="0" max="7" value={calcDays} onChange={(e) => setCalcDays(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num" /></div>
          <div><label className="block text-[11px] text-[#64748B] mb-1">Loss kg/wk</label><input type="number" step="0.05" min="0" max="1" value={calcRate} onChange={(e) => setCalcRate(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num" /></div>
        </div>

        <div className="p-4 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] flex flex-wrap items-center justify-between gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-4 text-xs flex-1">
            <div><span className="text-[#64748B]">BMR</span><div className="font-bold font-mono-num text-sm">{calcResult.bmr} kcal</div></div>
            <div><span className="text-[#64748B]">Est. TDEE</span><div className="font-bold font-mono-num text-sm">{calcResult.tdee} kcal</div></div>
            <div><span className="text-[#64748B]">Deficit</span><div className="font-bold font-mono-num text-sm">-{calcResult.recommendedDeficit} kcal</div></div>
            <div><span className="text-[#64748B]">Daily Target</span><div className="font-bold font-mono-num text-sm text-[#16A34A] dark:text-[#22C55E]">{calcResult.targetCalories} kcal</div></div>
            <div><span className="text-[#64748B]">Protein / Fat</span><div className="font-bold font-mono-num text-sm">{calcResult.proteinG}g / {calcResult.fatG}g</div></div>
            <div><span className="text-[#64748B]">Carbs / Fiber</span><div className="font-bold font-mono-num text-sm">{calcResult.carbsG}g / {calcResult.fiberG}g</div></div>
          </div>
          <button
            type="button"
            onClick={() =>
              onApplyCalculatedGoals(
                {
                  calories: calcResult.targetCalories,
                  proteinG: calcResult.proteinG,
                  carbsG: calcResult.carbsG,
                  fatG: calcResult.fatG,
                  fiberG: calcResult.fiberG,
                  waterMl: calcResult.waterMl,
                },
                Number(calcRate) || 0.75
              )
            }
            className="px-4 py-2 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-xs font-semibold whitespace-nowrap"
          >
            Apply to My Goals
          </button>
        </div>
        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{calcResult.safetyNote}</p>
      </section>
    </div>
  );
};
