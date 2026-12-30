import React, { useMemo, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { FitTrackDB, Habit } from '../types/fittrack';
import { addDays } from '../utils/date';

interface HabitsViewProps {
  db: FitTrackDB;
  selectedDate: string;
  onToggleHabit: (habitId: string) => void;
  onAddHabit: (habit: Habit) => void;
  onDeleteHabit: (id: string) => void;
}

export const HabitsView: React.FC<HabitsViewProps> = ({
  db,
  selectedDate,
  onToggleHabit,
  onAddHabit,
  onDeleteHabit,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Habit['category']>('nutrition');

  const activeHabits = db.habits.filter((h) => h.isActive);
  const last7 = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(selectedDate, i - 6)), [selectedDate]);

  const isDone = (habitId: string, date: string) =>
    db.habitLogs.some((hl) => hl.habitId === habitId && hl.date === date && hl.completed);

  const todayDone = activeHabits.filter((h) => isDone(h.id, selectedDate)).length;
  const pct = activeHabits.length ? Math.round((todayDone / activeHabits.length) * 100) : 0;

  const getStreak = (habitId: string) => {
    let s = 0;
    for (let i = 0; i < 30; i++) {
      if (isDone(habitId, addDays(selectedDate, -i))) s++;
      else break;
    }
    return s;
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddHabit({
      id: `hb-${Date.now()}`,
      title: title.trim(),
      category,
      isActive: true,
      createdAt: selectedDate,
    });
    setTitle('');
  };

  const cardCls = 'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Daily Habits</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Small consistent actions compound over time. Progress over perfection.
          </p>
        </div>
        <div className="text-sm font-mono-num font-semibold text-[#16A34A] dark:text-[#22C55E]">
          {todayDone} / {activeHabits.length} completed ({pct}%)
        </div>
      </div>

      <form onSubmit={handleAdd} className={`${cardCls} flex flex-wrap gap-3 items-center`}>
        <input type="text" placeholder="Add a custom daily habit…" value={title} onChange={(e) => setTitle(e.target.value)} className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm" />
        <select value={category} onChange={(e) => setCategory(e.target.value as Habit['category'])} className="px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm">
          <option value="nutrition">Nutrition</option>
          <option value="hydration">Hydration</option>
          <option value="fitness">Fitness</option>
          <option value="recovery">Recovery</option>
          <option value="tracking">Tracking</option>
        </select>
        <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-xs font-semibold">
          <Plus className="w-4 h-4" /> Add Habit
        </button>
      </form>

      <section className={`${cardCls} overflow-x-auto`}>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2E8F0] dark:border-[#293548] text-[#64748B]">
              <th className="py-2.5 pr-4 font-medium">Habit</th>
              {last7.map((d) => (
                <th key={d} className="py-2.5 px-2 text-center font-mono-num font-medium">{d.slice(8)}</th>
              ))}
              <th className="py-2.5 px-3 text-right font-medium">Streak</th>
              <th className="py-2.5 pl-2 text-right font-medium"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]/70 dark:divide-[#293548]/70">
            {activeHabits.map((h) => {
              const checkedToday = isDone(h.id, selectedDate);
              return (
                <tr key={h.id}>
                  <td className="py-3 pr-4">
                    <button type="button" onClick={() => onToggleHabit(h.id)} className="flex items-center gap-3 text-left">
                      <span className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${checkedToday ? 'bg-[#16A34A] border-[#16A34A] text-white' : 'border-slate-300 dark:border-slate-600'}`}>
                        {checkedToday && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div>
                        <div className="font-medium text-sm">{h.title}</div>
                        <div className="text-[11px] text-[#64748B] capitalize">{h.category}</div>
                      </div>
                    </button>
                  </td>
                  {last7.map((d) => {
                    const done = isDone(h.id, d);
                    return (
                      <td key={d} className="py-3 px-2 text-center">
                        <span className={`inline-block w-3.5 h-3.5 rounded-sm ${done ? 'bg-[#16A34A] dark:bg-[#22C55E]' : 'bg-slate-200 dark:bg-slate-700'}`} />
                      </td>
                    );
                  })}
                  <td className="py-3 px-3 text-right font-mono-num font-semibold">{getStreak(h.id)}d</td>
                  <td className="py-3 pl-2 text-right">
                    <button type="button" aria-label={`Delete habit ${h.title}`} onClick={() => onDeleteHabit(h.id)} className="p-1 text-[#64748B] hover:text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
};
