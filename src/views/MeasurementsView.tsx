import React, { useMemo, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import type { BodyMeasurement, FitTrackDB, ProgressPhoto } from '../types/fittrack';
import { ChartCanvas } from '../components/ChartCanvas';

interface MeasurementsViewProps {
  db: FitTrackDB;
  selectedDate: string;
  resolvedTheme: 'light' | 'dark';
  onAddMeasurement: (m: BodyMeasurement) => void;
  onDeleteMeasurement: (id: string) => void;
  onAddPhoto: (photo: ProgressPhoto) => void;
  onDeletePhoto: (id: string) => void;
}

const SITES: Array<{ key: keyof BodyMeasurement; label: string }> = [
  { key: 'waistCm', label: 'Waist' },
  { key: 'chestCm', label: 'Chest' },
  { key: 'neckCm', label: 'Neck' },
  { key: 'hipsCm', label: 'Hips' },
  { key: 'leftArmCm', label: 'Left arm' },
  { key: 'rightArmCm', label: 'Right arm' },
  { key: 'leftThighCm', label: 'Left thigh' },
  { key: 'rightThighCm', label: 'Right thigh' },
  { key: 'leftCalfCm', label: 'Left calf' },
  { key: 'rightCalfCm', label: 'Right calf' },
];

export const MeasurementsView: React.FC<MeasurementsViewProps> = ({
  db,
  selectedDate,
  resolvedTheme,
  onAddMeasurement,
  onDeleteMeasurement,
  onAddPhoto,
  onDeletePhoto,
}) => {
  const [unit, setUnit] = useState<'cm' | 'in'>(db.profile.units === 'imperial' ? 'in' : 'cm');
  const [tab, setTab] = useState<'measurements' | 'photos'>('measurements');
  const [form, setForm] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');

  // Photo gallery state
  const [angle, setAngle] = useState<'front' | 'side' | 'back'>('front');
  const [photoWeight, setPhotoWeight] = useState(String(db.profile.currentWeightKg));
  const [photoError, setPhotoError] = useState('');
  const [compareLeft, setCompareLeft] = useState<string>('');
  const [compareRight, setCompareRight] = useState<string>('');
  const [sliderPos, setSliderPos] = useState(50);

  const isDark = resolvedTheme === 'dark';
  const toDisplay = (cm?: number) => {
    if (cm === undefined || cm === null) return '—';
    return unit === 'cm' ? cm.toFixed(1) : (cm / 2.54).toFixed(1);
  };

  const sorted = useMemo(
    () => [...db.measurements].sort((a, b) => a.date.localeCompare(b.date)),
    [db.measurements]
  );
  const latest = sorted[sorted.length - 1];
  const first = sorted[0];

  const trendData = useMemo(
    () => ({
      labels: sorted.map((m) => m.date.slice(5)),
      datasets: [
        {
          label: `Waist (${unit})`,
          data: sorted.map((m) => (m.waistCm ? (unit === 'cm' ? m.waistCm : Number((m.waistCm / 2.54).toFixed(1))) : null)),
          borderColor: isDark ? '#22C55E' : '#16A34A',
          tension: 0.3,
        },
        {
          label: `Chest (${unit})`,
          data: sorted.map((m) => (m.chestCm ? (unit === 'cm' ? m.chestCm : Number((m.chestCm / 2.54).toFixed(1))) : null)),
          borderColor: isDark ? '#38BDF8' : '#0EA5E9',
          tension: 0.3,
        },
      ],
    }),
    [sorted, unit, isDark]
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const record: BodyMeasurement = {
      id: `bm-${Date.now()}`,
      date: selectedDate,
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    let hasValue = false;
    for (const s of SITES) {
      const raw = Number(form[s.key]);
      if (Number.isFinite(raw) && raw > 0) {
        (record as any)[s.key] = unit === 'cm' ? Math.round(raw * 10) / 10 : Math.round(raw * 2.54 * 10) / 10;
        hasValue = true;
      }
    }
    if (!hasValue) return;
    onAddMeasurement(record);
    setForm({});
    setNotes('');
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setPhotoError('Photo must be under 3 MB for local storage.');
      return;
    }
    setPhotoError('');
    const reader = new FileReader();
    reader.onload = () => {
      onAddPhoto({
        id: `ph-${Date.now()}`,
        date: selectedDate,
        angle,
        weightKg: Number(photoWeight) || undefined,
        dataUrl: String(reader.result ?? ''),
        createdAt: new Date().toISOString(),
      });
    };
    reader.readAsDataURL(file);
  };

  const leftPhoto = db.progressPhotos.find((p) => p.id === compareLeft) ?? db.progressPhotos[0];
  const rightPhoto = db.progressPhotos.find((p) => p.id === compareRight) ?? db.progressPhotos[db.progressPhotos.length - 1];

  const cardCls = 'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Body Measurements & Progress Photos</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Stored strictly locally — never uploaded to external services.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex p-1 rounded-lg bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548]">
            <button type="button" onClick={() => setTab('measurements')} className={`px-3 py-1 text-xs font-medium rounded ${tab === 'measurements' ? 'bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120]' : 'text-[#64748B]'}`}>Measurements</button>
            <button type="button" onClick={() => setTab('photos')} className={`px-3 py-1 text-xs font-medium rounded ${tab === 'photos' ? 'bg-[#172033] dark:bg-[#F8FAFC] text-white dark:text-[#0B1120]' : 'text-[#64748B]'}`}>Progress Photos ({db.progressPhotos.length})</button>
          </div>
          {tab === 'measurements' && (
            <div className="flex p-1 rounded-lg bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548]">
              <button type="button" onClick={() => setUnit('cm')} className={`px-2.5 py-1 text-xs font-medium rounded ${unit === 'cm' ? 'bg-[#16A34A] text-white' : 'text-[#64748B]'}`}>cm</button>
              <button type="button" onClick={() => setUnit('in')} className={`px-2.5 py-1 text-xs font-medium rounded ${unit === 'in' ? 'bg-[#16A34A] text-white' : 'text-[#64748B]'}`}>in</button>
            </div>
          )}
        </div>
      </div>

      {tab === 'measurements' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleSave} className={`${cardCls} lg:col-span-5 space-y-4`}>
            <h2 className="text-sm font-semibold">Record Measurements ({unit})</h2>
            <div className="grid grid-cols-2 gap-3">
              {SITES.map((s) => (
                <div key={s.key}>
                  <label className="block text-[11px] text-[#64748B] mb-1">{s.label} ({unit})</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder={latest ? toDisplay((latest as any)[s.key]) : '—'}
                    value={form[s.key] ?? ''}
                    onChange={(e) => setForm((p) => ({ ...p, [s.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num"
                  />
                </div>
              ))}
            </div>
            <input type="text" placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-sm font-semibold">Save Measurements</button>
          </form>

          <div className="lg:col-span-7 space-y-5">
            <section className={cardCls}>
              <h2 className="text-sm font-semibold mb-3">Waist & Chest Trend ({unit})</h2>
              {sorted.length < 2 ? (
                <p className="text-xs text-[#64748B] py-8 text-center">Add at least two entries to view trends.</p>
              ) : (
                <ChartCanvas type="line" data={trendData} height={220} />
              )}
            </section>

            <section className={cardCls}>
              <h2 className="text-sm font-semibold mb-3">Latest vs Baseline</h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                {SITES.map((s) => {
                  const l = latest ? (latest as any)[s.key] as number | undefined : undefined;
                  const f = first ? (first as any)[s.key] as number | undefined : undefined;
                  const delta = l !== undefined && f !== undefined ? (unit === 'cm' ? l - f : (l - f) / 2.54) : null;
                  return (
                    <div key={s.key} className="p-2.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0B1120]">
                      <div className="text-[11px] text-[#64748B]">{s.label}</div>
                      <div className="font-bold font-mono-num text-sm mt-0.5">{toDisplay(l)}</div>
                      {delta !== null && (
                        <div className={`text-[10px] font-mono-num ${delta <= 0 ? 'text-[#16A34A]' : 'text-[#F59E0B]'}`}>
                          {delta > 0 ? '+' : ''}{delta.toFixed(1)} {unit}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 pt-3 border-t border-[#E2E8F0] dark:border-[#293548]">
                <ul className="divide-y divide-[#E2E8F0]/70 dark:divide-[#293548]/70 text-xs">
                  {[...sorted].reverse().map((m) => (
                    <li key={m.id} className="py-2 flex items-center justify-between">
                      <span>{m.date} · Waist {toDisplay(m.waistCm)} {unit} · Chest {toDisplay(m.chestCm)} {unit}</span>
                      <button type="button" onClick={() => onDeleteMeasurement(m.id)} className="text-[#64748B] hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <section className={`${cardCls} flex flex-wrap items-center gap-3`}>
            <select value={angle} onChange={(e) => setAngle(e.target.value as 'front' | 'side' | 'back')} className="px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs">
              <option value="front">Front view</option>
              <option value="side">Side view</option>
              <option value="back">Back view</option>
            </select>
            <input type="number" step="0.1" value={photoWeight} onChange={(e) => setPhotoWeight(e.target.value)} placeholder="Weight kg" className="w-28 px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-xs font-mono-num" />
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#16A34A] text-white text-xs font-semibold cursor-pointer">
              <Camera className="w-4 h-4" />
              Upload Private Photo
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
            {photoError && <span className="text-xs text-red-600">{photoError}</span>}
          </section>

          {db.progressPhotos.length >= 2 && leftPhoto && rightPhoto && (
            <section className={cardCls}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="text-sm font-semibold">Before & After Comparison</h2>
                <div className="flex gap-2 text-xs">
                  <select value={leftPhoto.id} onChange={(e) => setCompareLeft(e.target.value)} className="px-2 py-1 rounded border border-[#E2E8F0] dark:border-[#293548] bg-[#F5F7FA] dark:bg-[#0B1120]">
                    {db.progressPhotos.map((p) => <option key={p.id} value={p.id}>{p.date} ({p.angle})</option>)}
                  </select>
                  <select value={rightPhoto.id} onChange={(e) => setCompareRight(e.target.value)} className="px-2 py-1 rounded border border-[#E2E8F0] dark:border-[#293548] bg-[#F5F7FA] dark:bg-[#0B1120]">
                    {db.progressPhotos.map((p) => <option key={p.id} value={p.id}>{p.date} ({p.angle})</option>)}
                  </select>
                </div>
              </div>
              <div className="relative max-w-md aspect-[3/4] mx-auto rounded-xl overflow-hidden bg-slate-900">
                <img src={rightPhoto.dataUrl} alt="After progress" className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 overflow-hidden" style={{ width: `${sliderPos}%` }}>
                  <img src={leftPhoto.dataUrl} alt="Before progress" className="w-full h-full object-cover max-w-none" style={{ width: '100vw', maxWidth: 448 }} />
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sliderPos}
                  onChange={(e) => setSliderPos(Number(e.target.value))}
                  aria-label="Comparison slider"
                  className="absolute inset-x-0 bottom-4 mx-auto w-3/4 accent-[#16A34A]"
                />
              </div>
            </section>
          )}

          {db.progressPhotos.length === 0 ? (
            <div className={`${cardCls} py-12 text-center text-sm text-[#64748B]`}>
              No progress photos saved yet. Upload front, side, or back photos privately to track visual changes over time.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {db.progressPhotos.map((p) => (
                <div key={p.id} className="rounded-xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] overflow-hidden">
                  <img src={p.dataUrl} alt={`${p.angle} progress ${p.date}`} className="w-full aspect-[3/4] object-cover" />
                  <div className="p-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-medium capitalize">{p.angle}</div>
                      <div className="text-[11px] text-[#64748B] font-mono-num">{p.date}{p.weightKg ? ` · ${p.weightKg}kg` : ''}</div>
                    </div>
                    <button type="button" onClick={() => onDeletePhoto(p.id)} className="p-1 text-[#64748B] hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
