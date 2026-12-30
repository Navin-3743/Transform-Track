import React, { useMemo, useState } from 'react';
import { Footprints, Moon } from 'lucide-react';
import type { FitTrackDB, SleepLog, StepLog } from '../types/fittrack';
import { addDays, calculateSleepHours } from '../utils/date';
import { ChartCanvas } from '../components/ChartCanvas';

interface RecoveryViewProps {
  db: FitTrackDB;
  selectedDate: string;
  resolvedTheme: 'light' | 'dark';
  onSaveSleep: (log: SleepLog) => void;
  onSaveSteps: (log: StepLog) => void;
}

export const RecoveryView: React.FC<RecoveryViewProps> = ({
  db,
  selectedDate,
  resolvedTheme,
  onSaveSleep,
  onSaveSteps,
}) => {
  const existingSleep = db.sleepLogs.find((s) => s.date === selectedDate);
  const existingStep = db.stepLogs.find((s) => s.date === selectedDate);

  const [bedtime, setBedtime] = useState(existingSleep?.bedtime ?? '23:15');
  const [wakeTime, setWakeTime] = useState(existingSleep?.wakeTime ?? '06:45');
  const [quality, setQuality] = useState(String(existingSleep?.quality ?? 4));
  const [energy, setEnergy] = useState(String(existingSleep?.energyLevel ?? 4));
  const [soreness, setSoreness] = useState(String(existingSleep?.muscleSoreness ?? 2));
  const [stress, setStress] = useState(String(existingSleep?.stressLevel ?? 2));
  const [sleepNotes, setSleepNotes] = useState(existingSleep?.notes ?? '');

  const [steps, setSteps] = useState(String(existingStep?.steps ?? 0));
  const [stepSource, setStepSource] = useState<'manual' | 'imported'>(existingStep?.source ?? 'manual');

  const isDark = resolvedTheme === 'dark';
  const computedHours = calculateSleepHours(bedtime, wakeTime);

  const last7 = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(selectedDate, i - 6)), [selectedDate]);
  const avgSleep = useMemo(() => {
    const vals = last7.map((d) => db.sleepLogs.find((s) => s.date === d)?.durationHours ?? 0).filter((v) => v > 0);
    return vals.length ? (vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1) : '0.0';
  }, [last7, db.sleepLogs]);

  const weeklySteps = useMemo(
    () => last7.map((d) => db.stepLogs.find((s) => s.date === d)?.steps ?? 0),
    [last7, db.stepLogs]
  );
  const avgSteps = Math.round(weeklySteps.reduce((s, v) => s + v, 0) / 7);
  const monthlySteps = db.stepLogs
    .filter((s) => s.date >= addDays(selectedDate, -29) && s.date <= selectedDate)
    .reduce((sum, s) => sum + s.steps, 0);

  const sleepChart = useMemo(
    () => ({
      labels: last7.map((d) => d.slice(5)),
      datasets: [
        {
          label: 'Sleep (hrs)',
          data: last7.map((d) => db.sleepLogs.find((s) => s.date === d)?.durationHours ?? 0),
          backgroundColor: isDark ? 'rgba(251,191,36,0.75)' : 'rgba(245,158,11,0.82)',
          borderRadius: 6,
          barThickness: 24,
        },
      ],
    }),
    [last7, db.sleepLogs, isDark]
  );

  const stepsChart = useMemo(
    () => ({
      labels: last7.map((d) => d.slice(5)),
      datasets: [
        {
          label: 'Steps',
          data: weeklySteps,
          backgroundColor: isDark ? 'rgba(34,197,94,0.75)' : 'rgba(22,163,74,0.82)',
          borderRadius: 6,
          barThickness: 24,
        },
      ],
    }),
    [last7, weeklySteps, isDark]
  );

  const handleSaveSleep = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSleep({
      id: existingSleep?.id ?? `sl-${selectedDate}`,
      date: selectedDate,
      bedtime,
      wakeTime,
      durationHours: computedHours,
      quality: Number(quality),
      energyLevel: Number(energy),
      muscleSoreness: Number(soreness),
      stressLevel: Number(stress),
      notes: sleepNotes.trim() || undefined,
      createdAt: existingSleep?.createdAt ?? new Date().toISOString(),
    });
  };

  const handleSaveSteps = (e: React.FormEvent) => {
    e.preventDefault();
    const s = Math.max(0, Math.round(Number(steps) || 0));
    onSaveSteps({
      id: existingStep?.id ?? `st-${selectedDate}`,
      date: selectedDate,
      steps: s,
      source: stepSource,
      createdAt: existingStep?.createdAt ?? new Date().toISOString(),
    });
  };

  const cardCls = 'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold tracking-tight">Sleep, Recovery & Daily Steps</h1>
        <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
          Simple recovery tracking based on your logs. Not a medical assessment.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Sleep Form + Chart */}
        <div className="space-y-5">
          <form onSubmit={handleSaveSleep} className={`${cardCls} space-y-4`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2"><Moon className="w-4 h-4 text-[#F59E0B]" /><h2 className="text-sm font-semibold">Sleep & Recovery Log</h2></div>
              <span className="font-mono-num text-sm font-semibold">{computedHours.toFixed(1)} hrs</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-[11px] text-[#64748B] mb-1">Bedtime</label><input type="time" value={bedtime} onChange={(e) => setBedtime(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num" /></div>
              <div><label className="block text-[11px] text-[#64748B] mb-1">Wake-up</label><input type="time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num" /></div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {[
                { label: 'Quality', val: quality, set: setQuality },
                { label: 'Energy', val: energy, set: setEnergy },
                { label: 'Soreness', val: soreness, set: setSoreness },
                { label: 'Stress', val: stress, set: setStress },
              ].map((item) => (
                <div key={item.label}>
                  <label className="block text-[11px] text-[#64748B] mb-1">{item.label} (1–5)</label>
                  <select value={item.val} onChange={(e) => item.set(e.target.value)} className="w-full px-2 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] font-mono-num">
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <input type="text" placeholder="Recovery notes…" value={sleepNotes} onChange={(e) => setSleepNotes(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-sm font-semibold">Save Sleep Log</button>
          </form>

          <section className={cardCls}>
            <div className="flex justify-between text-sm mb-3">
              <span className="font-semibold">7-Day Sleep Duration</span>
              <span className="font-mono-num text-xs text-[#64748B]">Avg {avgSleep} hrs</span>
            </div>
            <ChartCanvas type="bar" data={sleepChart} height={190} options={{ plugins: { legend: { display: false } } }} />
          </section>
        </div>

        {/* Steps Form + Chart */}
        <div className="space-y-5">
          <form onSubmit={handleSaveSteps} className={`${cardCls} space-y-4`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2"><Footprints className="w-4 h-4 text-[#16A34A] dark:text-[#22C55E]" /><h2 className="text-sm font-semibold">Daily Step Counter</h2></div>
              <span className="text-xs text-[#64748B] font-mono-num">Target {db.goals.steps.toLocaleString()}</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-[11px] text-[#64748B] mb-1">Steps</label>
                <input type="number" min="0" value={steps} onChange={(e) => setSteps(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-base font-mono-num" />
              </div>
              <div>
                <label className="block text-[11px] text-[#64748B] mb-1">Source</label>
                <select value={stepSource} onChange={(e) => setStepSource(e.target.value as 'manual' | 'imported')} className="w-full px-2.5 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs">
                  <option value="manual">Manual</option>
                  <option value="imported">Imported</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0B1120]">
              <div><div className="text-[#64748B]">Remaining</div><div className="font-bold font-mono-num">{Math.max(0, db.goals.steps - (Number(steps) || 0)).toLocaleString()}</div></div>
              <div><div className="text-[#64748B]">Est. km</div><div className="font-bold font-mono-num">{((Number(steps) || 0) * 0.00078).toFixed(1)} km</div></div>
              <div><div className="text-[#64748B]">30d total</div><div className="font-bold font-mono-num">{monthlySteps.toLocaleString()}</div></div>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#0EA5E9] text-white text-sm font-semibold">Save Steps</button>
          </form>

          <section className={cardCls}>
            <div className="flex justify-between text-sm mb-3">
              <span className="font-semibold">7-Day Step Count</span>
              <span className="font-mono-num text-xs text-[#64748B]">Avg {avgSteps.toLocaleString()} / day</span>
            </div>
            <ChartCanvas type="bar" data={stepsChart} height={190} options={{ plugins: { legend: { display: false } } }} />
          </section>
        </div>
      </div>
    </div>
  );
};
