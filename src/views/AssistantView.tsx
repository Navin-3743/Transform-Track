import React, { useEffect, useState } from 'react';
import { Camera, ChefHat, Sparkles } from 'lucide-react';
import type { FitTrackDB, FoodLogEntry, Recipe } from '../types/fittrack';
import { addDays } from '../utils/date';
import { computeWeightStats, sumFoodLogs } from '../utils/nutrition';

interface AssistantViewProps {
  db: FitTrackDB;
  selectedDate: string;
  currentTime: string;
  onLogDetectedFood: (entry: FoodLogEntry) => void;
  onSaveAIRecipe: (recipe: Recipe) => void;
}

export const AssistantView: React.FC<AssistantViewProps> = ({
  db,
  selectedDate,
  currentTime,
  onLogDetectedFood,
  onSaveAIRecipe,
}) => {
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);
  const [tab, setTab] = useState<'coach' | 'photo' | 'recipe'>('coach');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');

  // Photo state
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoMime, setPhotoMime] = useState('image/jpeg');
  const [photoNotes, setPhotoNotes] = useState('');
  const [photoResult, setPhotoResult] = useState<any>(null);

  // Recipe state
  const [recipePrompt, setRecipePrompt] = useState('High-protein Indian chicken or paneer dinner under 500 kcal');
  const [recipeResult, setRecipeResult] = useState<any>(null);

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d) => setAiAvailable(Boolean(d.available)))
      .catch(() => setAiAvailable(false));
  }, []);

  const buildContextSummary = () => {
    const dayLogs = db.foodLogs.filter((f) => f.date === selectedDate);
    const m = sumFoodLogs(dayLogs);
    const last7 = Array.from({ length: 7 }, (_, i) => addDays(selectedDate, i - 6));
    const avg7 = Math.round(
      last7.reduce((s, d) => s + db.foodLogs.filter((f) => f.date === d).reduce((a, b) => a + b.calories, 0), 0) / 7
    );
    const ws = computeWeightStats(db.weightLogs, db.profile.startingWeightKg, db.profile.targetWeightKg);
    return `Profile: ${db.profile.age}yo ${db.profile.gender}, ${db.profile.heightCm}cm, ${ws.current}kg (goal ${ws.target}kg, weekly trend ${ws.weeklyChange}kg). Dietary preference: ${db.profile.dietaryPreference}. Daily targets: ${db.goals.calories} kcal, ${db.goals.proteinG}g protein, ${db.goals.carbsG}g carbs, ${db.goals.fatG}g fat. Today (${selectedDate}): ${m.calories} kcal consumed (${db.goals.calories - m.calories} remaining), ${m.proteinG}g protein. 7-day avg intake: ${avg7} kcal.`;
  };

  const askCoach = async (question: string) => {
    setLoading(true);
    setError('');
    setReply('');
    try {
      const r = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: question, contextSummary: buildContextSummary() }),
      });
      const data = await r.json();
      if (!r.ok) setError(data.error || 'AI request failed.');
      else setReply(data.reply);
    } catch {
      setError('Could not reach the server. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoMime(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result ?? ''));
    reader.readAsDataURL(file);
  };

  const handleAnalyzePhoto = async () => {
    if (!photoPreview) return;
    setLoading(true);
    setError('');
    setPhotoResult(null);
    try {
      const r = await fetch('/api/ai/photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData: photoPreview, mimeType: photoMime, notes: photoNotes }),
      });
      const data = await r.json();
      if (!r.ok) setError(data.error || 'Photo recognition failed.');
      else setPhotoResult(data);
    } catch {
      setError('Network error while analyzing photo.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateRecipe = async () => {
    if (!recipePrompt.trim()) return;
    setLoading(true);
    setError('');
    setRecipeResult(null);
    try {
      const r = await fetch('/api/ai/recipe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: recipePrompt, dietaryPref: db.profile.dietaryPreference }),
      });
      const data = await r.json();
      if (!r.ok) setError(data.error || 'Recipe generation failed.');
      else setRecipeResult(data);
    } catch {
      setError('Network error while generating recipe.');
    } finally {
      setLoading(false);
    }
  };

  const cardCls = 'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold tracking-tight">AI Fitness Assistant</h1>
        <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
          Optional smart insights, photo meal estimation, and recipe generation. Photo nutrition values are estimates only.
        </p>
      </div>

      {aiAvailable === false && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-4 text-xs text-amber-900 dark:text-amber-200">
          Optional AI features require a configured server-side Gemini API key and internet access. All core FitTrack tracking features work 100% locally without it.
        </div>
      )}

      <div className="flex gap-1 p-1 rounded-xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] w-fit">
        {(
          [
            { id: 'coach', label: 'Daily & Weekly Insights', icon: Sparkles },
            { id: 'photo', label: 'Food Photo Estimator', icon: Camera },
            { id: 'recipe', label: 'Recipe Generator', icon: ChefHat },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => { setTab(t.id); setError(''); }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                tab === t.id ? 'bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120]' : 'text-[#64748B]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {tab === 'coach' && (
        <section className={`${cardCls} space-y-4`}>
          <div className="flex flex-wrap gap-2">
            {[
              'Summarize my nutrition today and spot any protein shortfall.',
              'Suggest 3 high-protein Indian dinner ideas matching my remaining calories.',
              'Analyze my 7-day calorie average and weight trend for sustainable fat loss.',
            ].map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => { setPrompt(q); askCoach(q); }}
                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#293548] text-xs hover:bg-slate-50 dark:hover:bg-slate-800 text-left"
              >
                {q}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Ask about meal swaps, remaining macros, or training consistency…"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm"
            />
            <button
              type="button"
              disabled={loading || !prompt.trim()}
              onClick={() => askCoach(prompt)}
              className="px-4 py-2 rounded-lg bg-[#16A34A] text-white text-sm font-medium disabled:opacity-50"
            >
              {loading ? 'Analyzing…' : 'Ask'}
            </button>
          </div>
          {reply && (
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm whitespace-pre-wrap leading-relaxed">
              {reply}
            </div>
          )}
        </section>
      )}

      {tab === 'photo' && (
        <section className={`${cardCls} space-y-4 max-w-2xl`}>
          <p className="text-xs text-[#64748B]">
            Upload a meal photo to identify foods and estimate portions. You review and confirm every item before logging.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#16A34A] text-white text-xs font-semibold cursor-pointer">
              <Camera className="w-4 h-4" /> Choose Meal Photo
              <input type="file" accept="image/*" onChange={handlePhotoFile} className="hidden" />
            </label>
            <input type="text" placeholder="Optional hint (e.g. cooked in 1 tsp oil)" value={photoNotes} onChange={(e) => setPhotoNotes(e.target.value)} className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs" />
          </div>
          {photoPreview && (
            <div className="space-y-3">
              <img src={photoPreview} alt="Meal upload preview" className="w-full max-h-64 object-cover rounded-xl" />
              <button type="button" disabled={loading} onClick={handleAnalyzePhoto} className="px-4 py-2 rounded-lg bg-[#0EA5E9] text-white text-xs font-semibold disabled:opacity-50">
                {loading ? 'Estimating meal…' : 'Estimate Nutrition'}
              </button>
            </div>
          )}
          {photoResult && (
            <div className="space-y-3 pt-3 border-t border-[#E2E8F0] dark:border-[#293548]">
              <p className="text-xs font-medium">{photoResult.summary}</p>
              <p className="text-[11px] text-[#64748B]">{photoResult.disclaimer}</p>
              <ul className="divide-y divide-[#E2E8F0] dark:divide-[#293548] text-xs">
                {(photoResult.items ?? []).map((item: any, idx: number) => (
                  <li key={idx} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium">{item.name} (~{item.estimatedGrams}g)</div>
                      <div className="text-[11px] font-mono-num text-[#64748B]">
                        {item.calories} kcal · P {item.proteinG}g · C {item.carbsG}g · F {item.fatG}g
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onLogDetectedFood({
                          id: `ai-${Date.now()}-${idx}`,
                          date: selectedDate,
                          time: currentTime,
                          mealCategory: 'lunch',
                          foodId: 'ai-estimate',
                          foodName: `${item.name} (est.)`,
                          category: 'Custom',
                          dietType: 'veg',
                          quantity: item.estimatedGrams,
                          unit: 'g',
                          gramsEquivalent: item.estimatedGrams,
                          prepMethod: 'raw',
                          rawOrCooked: 'cooked',
                          calories: Math.round(item.calories),
                          proteinG: Number(item.proteinG) || 0,
                          carbsG: Number(item.carbsG) || 0,
                          fatG: Number(item.fatG) || 0,
                          fiberG: Number(item.fiberG) || 0,
                          sugarG: 0,
                          sodiumMg: 0,
                          notes: 'Estimated from meal photo — verify portion.',
                          createdAt: new Date().toISOString(),
                        })
                      }
                      className="px-2.5 py-1 rounded bg-[#16A34A] text-white text-[11px] font-medium"
                    >
                      Confirm & Log
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {tab === 'recipe' && (
        <section className={`${cardCls} space-y-4 max-w-2xl`}>
          <textarea rows={2} value={recipePrompt} onChange={(e) => setRecipePrompt(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm" />
          <button type="button" disabled={loading} onClick={handleGenerateRecipe} className="px-4 py-2 rounded-lg bg-[#16A34A] text-white text-xs font-semibold disabled:opacity-50">
            {loading ? 'Generating recipe…' : 'Generate High-Protein Recipe'}
          </button>
          {recipeResult && (
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">{recipeResult.name}</h3>
                  <p className="text-[#64748B] mt-0.5">{recipeResult.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const ings = (recipeResult.ingredients ?? []).map((i: any, idx: number) => ({
                      foodId: `ai-ing-${idx}`,
                      foodName: i.name,
                      grams: i.grams,
                      calories: i.calories,
                      proteinG: i.proteinG,
                      carbsG: i.carbsG,
                      fatG: i.fatG,
                      fiberG: i.fiberG ?? 0,
                      sugarG: 0,
                      sodiumMg: 0,
                    }));
                    onSaveAIRecipe({
                      id: `rec-ai-${Date.now()}`,
                      name: recipeResult.name,
                      description: recipeResult.description,
                      ingredients: ings,
                      cookedWeightG: recipeResult.cookedWeightG || 300,
                      servings: recipeResult.servings || 2,
                      totalCalories: ings.reduce((s: number, i: any) => s + i.calories, 0),
                      totalProteinG: ings.reduce((s: number, i: any) => s + i.proteinG, 0),
                      totalCarbsG: ings.reduce((s: number, i: any) => s + i.carbsG, 0),
                      totalFatG: ings.reduce((s: number, i: any) => s + i.fatG, 0),
                      totalFiberG: ings.reduce((s: number, i: any) => s + i.fiberG, 0),
                      totalSugarG: 0,
                      totalSodiumMg: 0,
                      createdAt: new Date().toISOString(),
                    });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#16A34A] text-white font-medium whitespace-nowrap"
                >
                  Save Recipe
                </button>
              </div>
              <ul className="space-y-1 list-disc pl-4">
                {(recipeResult.ingredients ?? []).map((i: any, idx: number) => (
                  <li key={idx}>{i.name} — {i.grams}g ({i.calories} kcal, {i.proteinG}g P)</li>
                ))}
              </ul>
              <ol className="space-y-1 list-decimal pl-4 pt-2 border-t border-[#E2E8F0] dark:border-[#293548]">
                {(recipeResult.steps ?? []).map((s: string, idx: number) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
