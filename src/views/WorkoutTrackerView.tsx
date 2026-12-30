import React, { useEffect, useMemo, useState } from 'react';
import { Pause, Play, Plus, RotateCcw, Trash2, Trophy } from 'lucide-react';
import type {
  CardioEntry,
  CardioType,
  FitTrackDB,
  MuscleGroup,
  WorkoutExercise,
  WorkoutLog,
} from '../types/fittrack';
import { CARDIO_TYPES, EXERCISE_CATALOG, MUSCLE_GROUPS } from '../data/exercises';
import {
  calculateWorkoutVolume,
  detectPersonalRecords,
  estimateCardioCalories,
} from '../utils/nutrition';

interface WorkoutTrackerViewProps {
  db: FitTrackDB;
  selectedDate: string;
  onSaveWorkout: (workout: WorkoutLog) => void;
  onDeleteWorkout: (id: string) => void;
}

export const WorkoutTrackerView: React.FC<WorkoutTrackerViewProps> = ({
  db,
  selectedDate,
  onSaveWorkout,
  onDeleteWorkout,
}) => {
  const existing = db.workouts.find((w) => w.date === selectedDate);
  const [title, setTitle] = useState(existing?.title ?? 'Push Day');
  const [isRestDay, setIsRestDay] = useState(existing?.isRestDay ?? false);
  const [durationMin, setDurationMin] = useState(String(existing?.durationMin ?? 120));
  const [exercises, setExercises] = useState<WorkoutExercise[]>(existing?.exercises ?? []);
  const [cardio, setCardio] = useState<CardioEntry[]>(existing?.cardio ?? []);
  const [notes, setNotes] = useState(existing?.notes ?? '');

  // Exercise adder
  const [exSearch, setExSearch] = useState('');
  const [exName, setExName] = useState(EXERCISE_CATALOG[0].name);
  const [exGroup, setExGroup] = useState<MuscleGroup>('Chest');

  // Cardio adder
  const [cType, setCType] = useState<CardioType>('Treadmill');
  const [cDur, setCDur] = useState('30');
  const [cDist, setCDist] = useState('2.5');
  const [cInt, setCInt] = useState<'low' | 'moderate' | 'vigorous'>('moderate');

  // Rest timer
  const [restRemaining, setRestRemaining] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    const found = db.workouts.find((w) => w.date === selectedDate);
    setTitle(found?.title ?? 'Strength & Cardio');
    setIsRestDay(found?.isRestDay ?? false);
    setDurationMin(String(found?.durationMin ?? 120));
    setExercises(found?.exercises ?? []);
    setCardio(found?.cardio ?? []);
    setNotes(found?.notes ?? '');
  }, [selectedDate, db.workouts]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const prs = useMemo(() => detectPersonalRecords(db.workouts), [db.workouts]);
  const totalVolume = useMemo(
    () =>
      exercises.reduce(
        (sum, ex) =>
          sum + ex.sets.filter((s) => s.completed).reduce((s2, s) => s2 + s.reps * s.weightKg, 0),
        0
      ),
    [exercises]
  );

  const filteredExercises = useMemo(() => {
    const q = exSearch.trim().toLowerCase();
    return EXERCISE_CATALOG.filter((e) => !q || e.name.toLowerCase().includes(q) || e.muscleGroup.toLowerCase().includes(q));
  }, [exSearch]);

  const handleLoadTemplate = (tplId: string) => {
    const tpl = db.workoutTemplates.find((t) => t.id === tplId);
    if (!tpl) return;
    setTitle(tpl.name);
    setIsRestDay(false);
    setExercises(
      tpl.exercises.map((e, idx) => ({
        id: `ex-${Date.now()}-${idx}`,
        name: e.name,
        muscleGroup: e.muscleGroup,
        restSeconds: e.restSeconds,
        sets: Array.from({ length: e.sets }, (_, sIdx) => ({
          id: `s-${Date.now()}-${idx}-${sIdx}`,
          reps: e.reps,
          weightKg: 40,
          completed: true,
        })),
      }))
    );
    if (tpl.cardio) {
      setCardio(
        tpl.cardio.map((c, idx) => ({
          id: `c-${Date.now()}-${idx}`,
          type: c.type,
          durationMin: c.durationMin,
          intensity: c.intensity,
          estimatedCalories: estimateCardioCalories(c.type, c.durationMin, db.profile.currentWeightKg, c.intensity),
        }))
      );
    }
  };

  const handleAddExercise = () => {
    if (!exName.trim()) return;
    setExercises((prev) => [
      ...prev,
      {
        id: `ex-${Date.now()}`,
        name: exName.trim(),
        muscleGroup: exGroup,
        restSeconds: 90,
        sets: [{ id: `s-${Date.now()}`, reps: 10, weightKg: 40, completed: true }],
      },
    ]);
  };

  const handleAddSet = (exId: string) => {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [...ex.sets, { id: `s-${Date.now()}`, reps: last?.reps ?? 10, weightKg: last?.weightKg ?? 40, completed: true }],
        };
      })
    );
  };

  const handleUpdateSet = (exId: string, setId: string, field: 'reps' | 'weightKg' | 'completed', value: number | boolean) => {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === exId
          ? { ...ex, sets: ex.sets.map((s) => (s.id === setId ? { ...s, [field]: value } : s)) }
          : ex
      )
    );
  };

  const handleAddCardio = () => {
    const dur = Math.max(1, Number(cDur) || 30);
    setCardio((prev) => [
      ...prev,
      {
        id: `c-${Date.now()}`,
        type: cType,
        durationMin: dur,
        distanceKm: Number(cDist) || undefined,
        intensity: cInt,
        estimatedCalories: estimateCardioCalories(cType, dur, db.profile.currentWeightKg, cInt),
      },
    ]);
  };

  const handleSave = () => {
    onSaveWorkout({
      id: existing?.id ?? `wo-${selectedDate}`,
      date: selectedDate,
      title: title.trim() || 'Workout',
      isRestDay,
      durationMin: Math.max(0, Number(durationMin) || 0),
      completed: true,
      exercises: isRestDay ? [] : exercises,
      cardio,
      notes: notes.trim() || undefined,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
  };

  const formatTimer = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  const cardCls = 'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Workout Tracker</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Exercise calories are tracked separately and do not increase your daily food target.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {db.workoutTemplates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleLoadTemplate(tpl.id)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#293548] bg-white dark:bg-[#151E2E] text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Load {tpl.name.split(' (')[0]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Session Builder */}
        <div className="xl:col-span-8 space-y-5">
          <section className={`${cardCls} space-y-4`}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-[#64748B] mb-1">Session Title</label>
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-medium" />
              </div>
              <div>
                <label className="block text-[11px] text-[#64748B] mb-1">Duration (min)</label>
                <input type="number" min="0" value={durationMin} onChange={(e) => setDurationMin(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm font-mono-num" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isRestDay} onChange={(e) => setIsRestDay(e.target.checked)} className="accent-[#16A34A]" />
                Planned rest / recovery day
              </label>
              <span className="font-mono-num text-[#64748B]">
                Total strength volume: <strong className="text-[#172033] dark:text-[#F8FAFC]">{Math.round(totalVolume).toLocaleString()} kg</strong>
              </span>
            </div>

            {!isRestDay && (
              <>
                <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#293548] space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="search"
                      placeholder="Filter exercises…"
                      value={exSearch}
                      onChange={(e) => setExSearch(e.target.value)}
                      className="w-40 px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs"
                    />
                    <select
                      value={exName}
                      onChange={(e) => {
                        setExName(e.target.value);
                        const match = EXERCISE_CATALOG.find((x) => x.name === e.target.value);
                        if (match) setExGroup(match.muscleGroup);
                      }}
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs"
                    >
                      {filteredExercises.map((ex) => (
                        <option key={ex.name} value={ex.name}>{ex.name} ({ex.muscleGroup})</option>
                      ))}
                    </select>
                    <select value={exGroup} onChange={(e) => setExGroup(e.target.value as MuscleGroup)} className="px-2 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs">
                      {MUSCLE_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                    <button type="button" onClick={handleAddExercise} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120] text-xs font-medium">
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {exercises.map((ex) => (
                    <div key={ex.id} className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-semibold">{ex.name}</div>
                          <div className="text-[11px] text-[#64748B]">{ex.muscleGroup} · Rest {ex.restSeconds}s</div>
                        </div>
                        <button type="button" onClick={() => setExercises((p) => p.filter((x) => x.id !== ex.id))} className="text-[#64748B] hover:text-red-600">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {ex.sets.map((s, idx) => (
                          <div key={s.id} className="flex items-center gap-2 text-xs font-mono-num">
                            <span className="w-10 text-[#64748B]">Set {idx + 1}</span>
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={s.weightKg}
                              onChange={(e) => handleUpdateSet(ex.id, s.id, 'weightKg', Number(e.target.value))}
                              className="w-20 px-2 py-1 rounded bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548]"
                            />
                            <span className="text-[#64748B]">kg ×</span>
                            <input
                              type="number"
                              min="0"
                              value={s.reps}
                              onChange={(e) => handleUpdateSet(ex.id, s.id, 'reps', Number(e.target.value))}
                              className="w-16 px-2 py-1 rounded bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548]"
                            />
                            <span className="text-[#64748B]">reps</span>
                            <label className="ml-auto flex items-center gap-1 cursor-pointer">
                              <input type="checkbox" checked={s.completed} onChange={(e) => handleUpdateSet(ex.id, s.id, 'completed', e.target.checked)} className="accent-[#16A34A]" />
                              Done
                            </label>
                          </div>
                        ))}
                      </div>
                      <button type="button" onClick={() => handleAddSet(ex.id)} className="text-xs font-medium text-[#16A34A] dark:text-[#22C55E] hover:underline">
                        + Add Set
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Cardio section */}
            <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#293548] space-y-3">
              <h3 className="text-sm font-semibold">Cardio</h3>
              <div className="flex flex-wrap gap-2">
                <select value={cType} onChange={(e) => setCType(e.target.value as CardioType)} className="px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs">
                  {CARDIO_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input type="number" min="1" placeholder="min" value={cDur} onChange={(e) => setCDur(e.target.value)} className="w-20 px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num" />
                <input type="number" min="0" step="0.1" placeholder="km" value={cDist} onChange={(e) => setCDist(e.target.value)} className="w-20 px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num" />
                <select value={cInt} onChange={(e) => setCInt(e.target.value as 'low' | 'moderate' | 'vigorous')} className="px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs">
                  <option value="low">Low</option>
                  <option value="moderate">Moderate</option>
                  <option value="vigorous">Vigorous</option>
                </select>
                <button type="button" onClick={handleAddCardio} className="px-3 py-1.5 rounded-lg bg-[#0EA5E9] text-white text-xs font-medium">
                  + Cardio
                </button>
              </div>
              {cardio.length > 0 && (
                <ul className="divide-y divide-[#E2E8F0] dark:divide-[#293548] text-xs">
                  {cardio.map((c) => (
                    <li key={c.id} className="py-2 flex items-center justify-between">
                      <span>{c.type} · {c.durationMin} min{c.distanceKm ? ` · ${c.distanceKm} km` : ''} · {c.intensity}</span>
                      <span className="flex items-center gap-3 font-mono-num text-[#64748B]">
                        ~{c.estimatedCalories} kcal est.
                        <button type="button" onClick={() => setCardio((p) => p.filter((x) => x.id !== c.id))} className="text-red-500">×</button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <textarea
              rows={2}
              placeholder="Workout notes…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs"
            />

            <div className="flex items-center justify-between gap-3">
              {existing ? (
                <button type="button" onClick={() => onDeleteWorkout(existing.id)} className="px-3 py-2 rounded-lg text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30">
                  Delete Session
                </button>
              ) : <div />}
              <button type="button" onClick={handleSave} className="px-5 py-2.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-sm font-semibold">
                Save Workout
              </button>
            </div>
          </section>
        </div>

        {/* Side Column: Rest Timer, PRs, History */}
        <div className="xl:col-span-4 space-y-5">
          <section className={cardCls}>
            <h2 className="text-sm font-semibold mb-3">Rest Timer</h2>
            <div className="text-center py-3">
              <div className="text-4xl font-bold font-mono-num">{formatTimer(restRemaining)}</div>
              <div className="flex justify-center gap-2 mt-4">
                {[60, 90, 120, 180].map((s) => (
                  <button key={s} type="button" onClick={() => { setRestRemaining(s); setTimerRunning(false); }} className="px-2.5 py-1 rounded border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num">
                    {s}s
                  </button>
                ))}
              </div>
              <div className="flex justify-center gap-2 mt-4">
                <button type="button" onClick={() => setTimerRunning((v) => !v)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#16A34A] text-white text-xs font-semibold">
                  {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {timerRunning ? 'Pause' : 'Start'}
                </button>
                <button type="button" onClick={() => { setTimerRunning(false); setRestRemaining(90); }} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-[#293548] text-xs">
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              </div>
            </div>
          </section>

          <section className={cardCls}>
            <div className="flex items-center gap-2 mb-3">
              <Trophy className="w-4 h-4 text-[#F59E0B]" />
              <h2 className="text-sm font-semibold">Personal Records</h2>
            </div>
            {Object.keys(prs).length === 0 ? (
              <p className="text-xs text-[#64748B]">Log strength sets to automatically detect personal records.</p>
            ) : (
              <ul className="divide-y divide-[#E2E8F0] dark:divide-[#293548] text-xs">
                {Object.entries(prs).slice(0, 8).map(([name, pr]) => (
                  <li key={name} className="py-2 flex items-center justify-between">
                    <span className="capitalize truncate pr-2">{name}</span>
                    <span className="font-mono-num font-semibold shrink-0">{pr.weightKg} kg × {pr.reps}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={cardCls}>
            <h2 className="text-sm font-semibold mb-3">Recent Sessions</h2>
            <ul className="divide-y divide-[#E2E8F0] dark:divide-[#293548] text-xs">
              {[...db.workouts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7).map((wo) => (
                <li key={wo.id} className="py-2 flex items-center justify-between">
                  <div>
                    <div className="font-medium">{wo.title}</div>
                    <div className="text-[11px] text-[#64748B] font-mono-num">{wo.date} · {wo.durationMin} min</div>
                  </div>
                  <span className="font-mono-num text-[#64748B]">
                    {wo.isRestDay ? 'Rest' : `${Math.round(calculateWorkoutVolume(wo)).toLocaleString()} kg`}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
