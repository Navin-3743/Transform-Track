import React, { useMemo, useState } from 'react';
import { Droplets, Trash2 } from 'lucide-react';
import type { BeverageType, FitTrackDB, WaterLog } from '../types/fittrack';
import { addDays } from '../utils/date';
import { ChartCanvas } from '../components/ChartCanvas';

interface WaterTrackerViewProps {
  db: FitTrackDB;
  selectedDate: string;
  resolvedTheme: 'light' | 'dark';
  onAddWater: (amountMl: number, beverageType: BeverageType, label?: string, calories?: number) => void;
  onDeleteWater: (entry: WaterLog) => void;
  onUpdateTarget: (targetMl: number) => void;
}

export const WaterTrackerView: React.FC<WaterTrackerViewProps> = ({
  db,
  selectedDate,
  resolvedTheme,
  onAddWater,
  onDeleteWater,
  onUpdateTarget,
}) => {
  const [customMl, setCustomMl] = useState('350');
  const [beverageType, setBeverageType] = useState<BeverageType>('water');
  const [label, setLabel] = useState('');
  const [calories, setCalories] = useState('0');
  const [targetInput, setTargetInput] = useState(String(db.goals.waterMl));

  const isDark = resolvedTheme === 'dark';
  const dayLogs = useMemo(
    () =>
      db.waterLogs
        .filter((w) => w.date === selectedDate)
        .sort((a, b) => b.time.localeCompare(a.time)),
    [db.waterLogs, selectedDate]
  );

  const totalMl = dayLogs.reduce((s, w) => s + w.amountMl, 0);
  const totalBevKcal = dayLogs.reduce((s, w) => s + (w.calories || 0), 0);
  const pct = db.goals.waterMl > 0 ? Math.round((totalMl / db.goals.waterMl) * 100) : 0;
  const remaining = Math.max(0, db.goals.waterMl - totalMl);

  const last7Dates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(selectedDate, i - 6)),
    [selectedDate]
  );
  const weeklyData = useMemo(
    () => ({
      labels: last7Dates.map((d) => d.slice(5)),
      datasets: [
        {
          label: 'Hydration (ml)',
          data: last7Dates.map((d) =>
            db.waterLogs.filter((w) => w.date === d).reduce((s, w) => s + w.amountMl, 0)
          ),
          backgroundColor: isDark ? 'rgba(56,189,248,0.8)' : 'rgba(14,165,233,0.82)',
          borderRadius: 6,
          barThickness: 28,
        },
        {
          label: 'Target',
          data: last7Dates.map(() => db.goals.waterMl),
          type: 'line' as const,
          borderColor: isDark ? '#22C55E' : '#16A34A',
          borderDash: [5, 5],
          borderWidth: 2,
          pointRadius: 0,
        },
      ],
    }),
    [last7Dates, db.waterLogs, db.goals.waterMl, isDark]
  );

  const chartOptions = useMemo(
    () => ({
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: isDark ? '#94A3B8' : '#64748B' } },
        y: { beginAtZero: true, grid: { color: isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)' }, ticks: { color: isDark ? '#94A3B8' : '#64748B' } },
      },
    }),
    [isDark]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ml = Number(customMl);
    if (!Number.isFinite(ml) || ml <= 0 || ml > 5000) return;
    onAddWater(ml, beverageType, label.trim() || undefined, Math.max(0, Number(calories) || 0));
    setLabel('');
    setCalories('0');
  };

  const cardCls = 'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold tracking-tight">Water & Hydration Tracker</h1>
        <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
          Aim steadily across the day without forcing excessive intake.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className={`${cardCls} lg:col-span-5 flex flex-col justify-between`}>
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold">Today's Progress</span>
              <Droplets className="w-5 h-5 text-[#0EA5E9] dark:text-[#38BDF8]" />
            </div>
            <div className="flex items-baseline gap-2 font-mono-num">
              <span className="text-4xl font-bold">{(totalMl / 1000).toFixed(2)}</span>
              <span className="text-sm text-[#64748B]">/ {(db.goals.waterMl / 1000).toFixed(1)} L</span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 tabular-nums">
              {pct}% completed · {remaining} ml remaining
              {totalBevKcal > 0 ? ` · ${totalBevKcal} beverage kcal` : ''}
            </p>
            <div className="mt-4 h-3 rounded-full bg-sky-100 dark:bg-sky-950/60 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0EA5E9] dark:bg-[#38BDF8] transition-all duration-500"
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-5">
            {[250, 500, 750, 1000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => onAddWater(amt, 'water', 'Quick water')}
                className="py-2 rounded-lg border border-[#E2E8F0] dark:border-[#293548] text-xs font-semibold font-mono-num hover:border-[#0EA5E9] hover:text-[#0EA5E9] transition-colors"
              >
                +{amt >= 1000 ? '1 L' : `${amt} ml`}
              </button>
            ))}
          </div>
        </section>

        <section className={`${cardCls} lg:col-span-7 space-y-4`}>
          <h2 className="text-sm font-semibold">Log Custom Beverage</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#64748B] mb-1">Amount (ml)</label>
              <input type="number" min="1" max="5000" value={customMl} onChange={(e) => setCustomMl(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num" />
            </div>
            <div>
              <label className="block text-[11px] text-[#64748B] mb-1">Beverage Type</label>
              <select value={beverageType} onChange={(e) => setBeverageType(e.target.value as BeverageType)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm">
                <option value="water">Water</option>
                <option value="unsweetened">Unsweetened beverage</option>
                <option value="electrolyte">Electrolyte drink</option>
                <option value="other">Other beverage</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#64748B] mb-1">Label / Note</label>
              <input type="text" placeholder="e.g. Workout hydration" value={label} onChange={(e) => setLabel(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm" />
            </div>
            <div>
              <label className="block text-[11px] text-[#64748B] mb-1">Beverage Calories (kcal)</label>
              <input type="number" min="0" value={calories} onChange={(e) => setCalories(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num" />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" className="w-full py-2.5 rounded-lg bg-[#0EA5E9] text-white text-sm font-semibold hover:bg-sky-600 transition-colors">
                Log Beverage
              </button>
            </div>
          </form>

          <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#293548] flex items-center gap-2 text-xs">
            <span className="text-[#64748B]">Daily target (ml):</span>
            <input type="number" min="1000" max="6000" step="100" value={targetInput} onChange={(e) => setTargetInput(e.target.value)} className="w-24 px-2 py-1 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] font-mono-num" />
            <button type="button" onClick={() => onUpdateTarget(Math.max(1000, Number(targetInput) || 3500))} className="px-3 py-1 rounded-lg border border-[#E2E8F0] dark:border-[#293548] font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
              Update Target
            </button>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className={`${cardCls} lg:col-span-7`}>
          <h2 className="text-sm font-semibold mb-4">Weekly Hydration Trend</h2>
          <ChartCanvas type="bar" data={weeklyData as any} options={chartOptions} height={220} />
        </section>

        <section className={`${cardCls} lg:col-span-5`}>
          <h2 className="text-sm font-semibold mb-3">History for {selectedDate}</h2>
          {dayLogs.length === 0 ? (
            <p className="text-xs text-[#64748B] py-8 text-center">No hydration entries logged for this date.</p>
          ) : (
            <ul className="divide-y divide-[#E2E8F0] dark:divide-[#293548] max-h-64 overflow-y-auto">
              {dayLogs.map((entry) => (
                <li key={entry.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium">{entry.label || entry.beverageType}</div>
                    <div className="text-[11px] text-[#64748B] font-mono-num">
                      {entry.time} · {entry.beverageType}
                      {entry.calories > 0 ? ` · ${entry.calories} kcal` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold font-mono-num text-[#0EA5E9] dark:text-[#38BDF8]">
                      +{entry.amountMl} ml
                    </span>
                    <button type="button" aria-label={`Delete ${entry.amountMl}ml entry`} onClick={() => onDeleteWater(entry)} className="text-[#64748B] hover:text-red-600">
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
