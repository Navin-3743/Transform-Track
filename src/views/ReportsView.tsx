import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import type { FitTrackDB } from '../types/fittrack';
import { addDays } from '../utils/date';
import { calculateWorkoutVolume, computeWeightStats, sumFoodLogs } from '../utils/nutrition';
import { exportCSVReport, exportJSONBackup, exportPDFReport } from '../utils/pdfReport';

interface ReportsViewProps {
  db: FitTrackDB;
  selectedDate: string;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ db, selectedDate }) => {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const days = period === 'daily' ? 1 : period === 'weekly' ? 7 : 30;
  const startDate = addDays(selectedDate, -(days - 1));

  const summary = useMemo(() => {
    const foodLogs = db.foodLogs.filter((f) => f.date >= startDate && f.date <= selectedDate);
    const macros = sumFoodLogs(foodLogs);
    const waterTotal = db.waterLogs
      .filter((w) => w.date >= startDate && w.date <= selectedDate)
      .reduce((s, w) => s + w.amountMl, 0);
    const workouts = db.workouts.filter((w) => w.date >= startDate && w.date <= selectedDate && !w.isRestDay);
    const volume = workouts.reduce((s, w) => s + calculateWorkoutVolume(w), 0);
    const steps = db.stepLogs
      .filter((s) => s.date >= startDate && s.date <= selectedDate)
      .reduce((sum, s) => sum + s.steps, 0);
    const sleeps = db.sleepLogs.filter((s) => s.date >= startDate && s.date <= selectedDate);
    const avgSleep = sleeps.length ? sleeps.reduce((s, x) => s + x.durationHours, 0) / sleeps.length : 0;
    const habitLogs = db.habitLogs.filter((h) => h.date >= startDate && h.date <= selectedDate && h.completed);
    const possibleHabits = db.habits.filter((h) => h.isActive).length * days;
    const weightStats = computeWeightStats(db.weightLogs, db.profile.startingWeightKg, db.profile.targetWeightKg);

    return {
      avgCalories: Math.round(macros.calories / days),
      avgProtein: Math.round((macros.proteinG / days) * 10) / 10,
      avgCarbs: Math.round((macros.carbsG / days) * 10) / 10,
      avgFat: Math.round((macros.fatG / days) * 10) / 10,
      avgWater: Math.round(waterTotal / days),
      workoutsCount: workouts.length,
      volume: Math.round(volume),
      avgSteps: Math.round(steps / days),
      avgSleep: avgSleep.toFixed(1),
      habitPct: possibleHabits > 0 ? Math.round((habitLogs.length / possibleHabits) * 100) : 0,
      weightStats,
    };
  }, [db, startDate, selectedDate, days]);

  const cardCls = 'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Reports & Data Export</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5 tabular-nums">
            Period: {startDate} to {selectedDate}
          </p>
        </div>
        <div className="flex p-1 rounded-xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548]">
          {(['daily', 'weekly', 'monthly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${
                period === p ? 'bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120]' : 'text-[#64748B]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Report Preview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={cardCls}><div className="text-xs text-[#64748B]">Avg Calories</div><div className="text-2xl font-bold font-mono-num mt-1">{summary.avgCalories}</div><div className="text-[11px] text-[#64748B]">Target {db.goals.calories} kcal</div></div>
        <div className={cardCls}><div className="text-xs text-[#64748B]">Avg Protein</div><div className="text-2xl font-bold font-mono-num text-[#16A34A] dark:text-[#22C55E] mt-1">{summary.avgProtein}g</div><div className="text-[11px] text-[#64748B]">Target {db.goals.proteinG}g</div></div>
        <div className={cardCls}><div className="text-xs text-[#64748B]">Avg Water</div><div className="text-2xl font-bold font-mono-num text-[#0EA5E9] dark:text-[#38BDF8] mt-1">{(summary.avgWater / 1000).toFixed(2)}L</div><div className="text-[11px] text-[#64748B]">Target {(db.goals.waterMl / 1000).toFixed(1)}L</div></div>
        <div className={cardCls}><div className="text-xs text-[#64748B]">Habit Completion</div><div className="text-2xl font-bold font-mono-num mt-1">{summary.habitPct}%</div><div className="text-[11px] text-[#64748B]">{summary.workoutsCount} workouts logged</div></div>
      </div>

      <section className={`${cardCls} grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs`}>
        <div><span className="text-[#64748B]">Avg Carbs / Fat</span><div className="font-semibold font-mono-num text-sm mt-0.5">{summary.avgCarbs}g / {summary.avgFat}g</div></div>
        <div><span className="text-[#64748B]">Total Volume</span><div className="font-semibold font-mono-num text-sm mt-0.5">{summary.volume.toLocaleString()} kg</div></div>
        <div><span className="text-[#64748B]">Avg Daily Steps</span><div className="font-semibold font-mono-num text-sm mt-0.5">{summary.avgSteps.toLocaleString()}</div></div>
        <div><span className="text-[#64748B]">Avg Sleep</span><div className="font-semibold font-mono-num text-sm mt-0.5">{summary.avgSleep} hrs</div></div>
      </section>

      {/* Export Buttons */}
      <section className={`${cardCls} flex flex-wrap items-center gap-3`}>
        <button
          type="button"
          onClick={() => exportPDFReport(db, period, selectedDate)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-xs font-semibold"
        >
          <FileText className="w-4 h-4" />
          Download PDF Report
        </button>
        <button
          type="button"
          onClick={() => exportCSVReport(db, startDate, selectedDate)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#293548] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Export Food Log CSV
        </button>
        <button
          type="button"
          onClick={() => exportJSONBackup(db)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#293548] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Download className="w-4 h-4" />
          Download Full JSON Backup
        </button>
      </section>
    </div>
  );
};
