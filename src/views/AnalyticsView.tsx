import React, { useMemo, useState } from 'react';
import type { FitTrackDB } from '../types/fittrack';
import { addDays } from '../utils/date';
import { calculateWorkoutVolume } from '../utils/nutrition';
import { ChartCanvas } from '../components/ChartCanvas';

interface AnalyticsViewProps {
  db: FitTrackDB;
  selectedDate: string;
  resolvedTheme: 'light' | 'dark';
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ db, selectedDate, resolvedTheme }) => {
  const [range, setRange] = useState<7 | 14 | 30 | 90>(14);
  const isDark = resolvedTheme === 'dark';

  const dates = useMemo(
    () => Array.from({ length: range }, (_, i) => addDays(selectedDate, i - (range - 1))),
    [range, selectedDate]
  );

  const textColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';

  const commonScales = useMemo(
    () => ({
      x: { grid: { display: false }, ticks: { color: textColor, maxTicksLimit: 8 } },
      y: { beginAtZero: true, grid: { color: gridColor }, ticks: { color: textColor } },
    }),
    [textColor, gridColor]
  );

  const calTrend = useMemo(
    () => ({
      labels: dates.map((d) => d.slice(5)),
      datasets: [
        {
          label: 'Calories',
          data: dates.map((d) => db.foodLogs.filter((f) => f.date === d).reduce((s, f) => s + f.calories, 0)),
          borderColor: isDark ? '#22C55E' : '#16A34A',
          backgroundColor: isDark ? 'rgba(34,197,94,0.12)' : 'rgba(22,163,74,0.10)',
          fill: true,
          tension: 0.3,
        },
        {
          label: 'Target',
          data: dates.map(() => db.goals.calories),
          borderColor: isDark ? '#38BDF8' : '#0EA5E9',
          borderDash: [5, 5],
          pointRadius: 0,
        },
      ],
    }),
    [dates, db.foodLogs, db.goals.calories, isDark]
  );

  const macroTrend = useMemo(
    () => ({
      labels: dates.map((d) => d.slice(5)),
      datasets: [
        {
          label: 'Protein (g)',
          data: dates.map((d) => Math.round(db.foodLogs.filter((f) => f.date === d).reduce((s, f) => s + f.proteinG, 0))),
          borderColor: '#16A34A',
          tension: 0.3,
        },
        {
          label: 'Carbs (g)',
          data: dates.map((d) => Math.round(db.foodLogs.filter((f) => f.date === d).reduce((s, f) => s + f.carbsG, 0))),
          borderColor: '#0EA5E9',
          tension: 0.3,
        },
        {
          label: 'Fat (g)',
          data: dates.map((d) => Math.round(db.foodLogs.filter((f) => f.date === d).reduce((s, f) => s + f.fatG, 0))),
          borderColor: '#F59E0B',
          tension: 0.3,
        },
      ],
    }),
    [dates, db.foodLogs]
  );

  const macroDistribution = useMemo(() => {
    const logs = db.foodLogs.filter((f) => f.date >= dates[0] && f.date <= selectedDate);
    const p = logs.reduce((s, f) => s + f.proteinG * 4, 0);
    const c = logs.reduce((s, f) => s + f.carbsG * 4, 0);
    const fat = logs.reduce((s, f) => s + f.fatG * 9, 0);
    return {
      labels: ['Protein', 'Carbs', 'Fat'],
      datasets: [
        {
          data: [Math.round(p), Math.round(c), Math.round(fat)],
          backgroundColor: isDark ? ['#22C55E', '#38BDF8', '#F59E0B'] : ['#16A34A', '#0EA5E9', '#F59E0B'],
          borderColor: isDark ? '#151E2E' : '#FFFFFF',
          borderWidth: 2,
        },
      ],
    };
  }, [db.foodLogs, dates, selectedDate, isDark]);

  const workoutVolumeChart = useMemo(
    () => ({
      labels: dates.map((d) => d.slice(5)),
      datasets: [
        {
          label: 'Volume (kg)',
          data: dates.map((d) => {
            const w = db.workouts.find((x) => x.date === d);
            return w && !w.isRestDay ? Math.round(calculateWorkoutVolume(w)) : 0;
          }),
          backgroundColor: isDark ? 'rgba(56,189,248,0.8)' : 'rgba(14,165,233,0.8)',
          borderRadius: 5,
        },
      ],
    }),
    [dates, db.workouts, isDark]
  );

  const hydrationSleepChart = useMemo(
    () => ({
      labels: dates.map((d) => d.slice(5)),
      datasets: [
        {
          label: 'Water (L)',
          data: dates.map((d) => Number((db.waterLogs.filter((w) => w.date === d).reduce((s, w) => s + w.amountMl, 0) / 1000).toFixed(2))),
          borderColor: '#0EA5E9',
          tension: 0.3,
        },
        {
          label: 'Sleep (hrs)',
          data: dates.map((d) => db.sleepLogs.find((s) => s.date === d)?.durationHours ?? 0),
          borderColor: '#F59E0B',
          tension: 0.3,
        },
      ],
    }),
    [dates, db.waterLogs, db.sleepLogs]
  );

  const cardCls = 'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Nutrition, weight, training volume, hydration, and recovery trends.
          </p>
        </div>
        <div className="flex p-1 rounded-xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548]">
          {([7, 14, 30, 90] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${range === r ? 'bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120]' : 'text-[#64748B]'}`}
            >
              {r}d
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className={`${cardCls} lg:col-span-8`}>
          <h2 className="text-sm font-semibold mb-3">Daily Calorie Intake vs Target</h2>
          <ChartCanvas type="line" data={calTrend} options={{ scales: commonScales, plugins: { legend: { labels: { color: textColor, usePointStyle: true, boxWidth: 8 } } } }} height={240} />
        </section>
        <section className={`${cardCls} lg:col-span-4`}>
          <h2 className="text-sm font-semibold mb-3">Calorie Split by Macro ({range}d)</h2>
          <ChartCanvas type="doughnut" data={macroDistribution} options={{ cutout: '66%', plugins: { legend: { position: 'bottom', labels: { color: textColor, usePointStyle: true, boxWidth: 8, padding: 14 } } } }} height={240} />
        </section>
        <section className={`${cardCls} lg:col-span-6`}>
          <h2 className="text-sm font-semibold mb-3">Macronutrient Trend (g)</h2>
          <ChartCanvas type="line" data={macroTrend} options={{ scales: commonScales, plugins: { legend: { labels: { color: textColor, usePointStyle: true, boxWidth: 8 } } } }} height={230} />
        </section>
        <section className={`${cardCls} lg:col-span-6`}>
          <h2 className="text-sm font-semibold mb-3">Strength Training Volume (kg)</h2>
          <ChartCanvas type="bar" data={workoutVolumeChart} options={{ scales: commonScales, plugins: { legend: { display: false } } }} height={230} />
        </section>
        <section className={`${cardCls} lg:col-span-12`}>
          <h2 className="text-sm font-semibold mb-3">Hydration (L) & Sleep (hrs)</h2>
          <ChartCanvas type="line" data={hydrationSleepChart} options={{ scales: commonScales, plugins: { legend: { labels: { color: textColor, usePointStyle: true, boxWidth: 8 } } } }} height={220} />
        </section>
      </div>
    </div>
  );
};
