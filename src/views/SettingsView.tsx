import React, { useEffect, useState } from 'react';
import { Bell, DatabaseBackup, RotateCcw, Save, Smartphone, Upload } from 'lucide-react';
import type { AppSettings, FitTrackDB, NutritionGoals, UserProfile } from '../types/fittrack';
import { exportJSONBackup } from '../utils/pdfReport';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface SettingsViewProps {
  db: FitTrackDB;
  onUpdateProfile: (profile: UserProfile) => void;
  onUpdateGoals: (goals: NutritionGoals) => void;
  onUpdateSettings: (settings: AppSettings) => void;
  onRestoreState: (state: FitTrackDB) => void;
  onResetAll: () => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  db,
  onUpdateProfile,
  onUpdateGoals,
  onUpdateSettings,
  onRestoreState,
  onResetAll,
  onNotify,
}) => {
  const [profile, setProfile] = useState<UserProfile>(db.profile);
  const [goals, setGoals] = useState<NutritionGoals>(db.goals);
  const [settings, setSettings] = useState<AppSettings>(db.settings);
  const [backups, setBackups] = useState<Array<{ filename: string; sizeBytes: number; createdAt: string }>>([]);
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    setProfile(db.profile);
    setGoals(db.goals);
    setSettings(db.settings);
  }, [db.profile, db.goals, db.settings]);

  const loadBackups = () => {
    fetch('/api/backups')
      .then((r) => r.json())
      .then((d) => setBackups(d.backups ?? []))
      .catch(() => {});
  };

  useEffect(() => {
    loadBackups();
  }, []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(profile);
    onUpdateGoals(goals);
    onUpdateSettings(settings);
    onNotify('Profile, goals, and preferences saved.');
  };

  const handleCreateBackup = async () => {
    try {
      const r = await fetch('/api/backups', { method: 'POST' });
      const d = await r.json();
      if (r.ok) {
        onNotify(`Server backup created: ${d.backup.filename}`);
        loadBackups();
      } else {
        onNotify(d.error || 'Backup failed', 'error');
      }
    } catch {
      onNotify('Backup requires server connection.', 'error');
    }
  };

  const handleRestoreFile = async (filename: string) => {
    const r = await fetch('/api/backups/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename }),
    });
    const d = await r.json();
    if (r.ok && d.state) {
      onRestoreState(d.state);
      onNotify(`Restored from ${filename}`);
    } else {
      onNotify(d.error || 'Restore failed', 'error');
    }
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed.profile || !parsed.goals) {
          onNotify('Invalid FitTrack backup file.', 'error');
          return;
        }
        onRestoreState(parsed as FitTrackDB);
        onNotify('Backup JSON imported successfully.');
      } catch {
        onNotify('Could not parse JSON file.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleRequestNotifications = async () => {
    if (typeof Notification === 'undefined') {
      onNotify('Browser notifications are not supported here.', 'info');
      return;
    }
    const res = await Notification.requestPermission();
    if (res === 'granted') {
      onNotify('Notification permission granted!');
      new Notification('FitTrack', { body: 'Hydration and meal reminders are enabled.' });
    } else {
      onNotify(`Notification permission: ${res}`, 'info');
    }
  };

  const cardCls = 'rounded-2xl bg-white dark:bg-[#151E2E] border border-[#E2E8F0] dark:border-[#293548] p-5 space-y-4';
  const inputCls = 'w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm';

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Settings & Preferences</h1>
          <p className="text-xs md:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Every profile value, goal, and reminder is editable. Data stays local-first.
          </p>
        </div>
        <PWAInstallButton compact />
      </div>

      <form onSubmit={handleSaveProfile} className="space-y-5">
        <section className={cardCls}>
          <h2 className="text-sm font-semibold">Personal Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div><label className="block text-[11px] text-[#64748B] mb-1">Name</label><input type="text" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Age</label><input type="number" value={profile.age} onChange={(e) => setProfile({ ...profile, age: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Gender</label><select value={profile.gender} onChange={(e) => setProfile({ ...profile, gender: e.target.value as 'male' | 'female' })} className={inputCls}><option value="male">Male</option><option value="female">Female</option></select></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Height (cm)</label><input type="number" value={profile.heightCm} onChange={(e) => setProfile({ ...profile, heightCm: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Starting Weight (kg)</label><input type="number" step="0.1" value={profile.startingWeightKg} onChange={(e) => setProfile({ ...profile, startingWeightKg: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Target Weight (kg)</label><input type="number" step="0.1" value={profile.targetWeightKg} onChange={(e) => setProfile({ ...profile, targetWeightKg: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Workout Days / wk</label><input type="number" min="0" max="7" value={profile.workoutDaysPerWeek} onChange={(e) => setProfile({ ...profile, workoutDaysPerWeek: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Outside-Gym Activity</label><select value={profile.outsideGymActivity} onChange={(e) => setProfile({ ...profile, outsideGymActivity: e.target.value as UserProfile['outsideGymActivity'] })} className={inputCls}><option value="sedentary">Sedentary</option><option value="lightly_active">Lightly active</option><option value="moderately_active">Moderately active</option><option value="very_active">Very active</option></select></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Dietary Preference</label><select value={profile.dietaryPreference} onChange={(e) => setProfile({ ...profile, dietaryPreference: e.target.value as UserProfile['dietaryPreference'] })} className={inputCls}><option value="veg_and_non_veg">Veg & Non-veg</option><option value="vegetarian">Vegetarian</option><option value="eggetarian">Eggetarian</option></select></div>
          </div>
        </section>

        <section className={cardCls}>
          <h2 className="text-sm font-semibold">Daily Nutrition & Fitness Targets</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div><label className="block text-[11px] text-[#64748B] mb-1">Calories (kcal)</label><input type="number" value={goals.calories} onChange={(e) => setGoals({ ...goals, calories: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Protein (g)</label><input type="number" value={goals.proteinG} onChange={(e) => setGoals({ ...goals, proteinG: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Carbs (g)</label><input type="number" value={goals.carbsG} onChange={(e) => setGoals({ ...goals, carbsG: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Fat (g)</label><input type="number" value={goals.fatG} onChange={(e) => setGoals({ ...goals, fatG: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Fiber (g)</label><input type="number" value={goals.fiberG} onChange={(e) => setGoals({ ...goals, fiberG: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Water (ml)</label><input type="number" step="100" value={goals.waterMl} onChange={(e) => setGoals({ ...goals, waterMl: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Steps</label><input type="number" step="500" value={goals.steps} onChange={(e) => setGoals({ ...goals, steps: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Sleep (hrs)</label><input type="number" step="0.5" value={goals.sleepHours} onChange={(e) => setGoals({ ...goals, sleepHours: Number(e.target.value) })} className={`${inputCls} font-mono-num`} /></div>
          </div>
        </section>

        <section className={cardCls}>
          <h2 className="text-sm font-semibold">Appearance & Locale</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div><label className="block text-[11px] text-[#64748B] mb-1">Theme</label><select value={settings.theme} onChange={(e) => setSettings({ ...settings, theme: e.target.value as AppSettings['theme'] })} className={inputCls}><option value="light">Light mode</option><option value="dark">Dark mode</option><option value="system">System default</option></select></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Units</label><select value={profile.units} onChange={(e) => setProfile({ ...profile, units: e.target.value as 'metric' | 'imperial' })} className={inputCls}><option value="metric">Metric (kg, cm)</option><option value="imperial">Imperial (lb, in)</option></select></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Date Format</label><select value={settings.dateFormat} onChange={(e) => setSettings({ ...settings, dateFormat: e.target.value as AppSettings['dateFormat'] })} className={inputCls}><option value="MMM DD, YYYY">MMM DD, YYYY</option><option value="DD/MM/YYYY">DD/MM/YYYY</option><option value="YYYY-MM-DD">YYYY-MM-DD</option></select></div>
            <div><label className="block text-[11px] text-[#64748B] mb-1">Time Zone</label><input type="text" value={profile.timezone} onChange={(e) => setProfile({ ...profile, timezone: e.target.value })} className={inputCls} /></div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={settings.compactMode} onChange={(e) => setSettings({ ...settings, compactMode: e.target.checked })} className="accent-[#16A34A]" />
            Compact spacing mode
          </label>
        </section>

        <section className={cardCls}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2"><Bell className="w-4 h-4 text-[#16A34A]" /><h2 className="text-sm font-semibold">Reminders & Quiet Hours</h2></div>
            <button type="button" onClick={handleRequestNotifications} className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#293548] text-xs font-medium">
              Enable Browser Notifications
            </button>
          </div>
          <p className="text-[11px] text-[#64748B]">
            Browser and PWA background reminders depend on OS support and require the app to be granted notification permission.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {(
              [
                { key: 'breakfast', label: 'Breakfast' },
                { key: 'lunch', label: 'Lunch' },
                { key: 'dinner', label: 'Dinner' },
                { key: 'workout', label: 'Workout' },
                { key: 'sleep', label: 'Sleep' },
                { key: 'weight', label: 'Weight log' },
              ] as const
            ).map((r) => (
              <label key={r.key} className="flex items-center justify-between p-2.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120]">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settings.notifications[r.key].enabled}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        notifications: {
                          ...settings.notifications,
                          [r.key]: { ...settings.notifications[r.key], enabled: e.target.checked },
                        },
                      })
                    }
                    className="accent-[#16A34A]"
                  />
                  {r.label}
                </span>
                <span className="font-mono-num text-[11px] text-[#64748B]">{settings.notifications[r.key].time}</span>
              </label>
            ))}
          </div>
        </section>

        <div className="flex justify-end">
          <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-sm font-semibold">
            <Save className="w-4 h-4" />
            Save All Settings
          </button>
        </div>
      </form>

      {/* Data Management & Backups */}
      <section className={cardCls}>
        <div className="flex items-center gap-2"><DatabaseBackup className="w-4 h-4 text-[#0EA5E9]" /><h2 className="text-sm font-semibold">Data Management & Backups</h2></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleCreateBackup} className="px-3.5 py-2 rounded-lg bg-[#0EA5E9] text-white text-xs font-semibold">Create Server Backup</button>
          <button type="button" onClick={() => exportJSONBackup(db)} className="px-3.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-[#293548] text-xs font-semibold">Download JSON</button>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-[#293548] text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import JSON Backup
            <input type="file" accept="application/json" onChange={handleImportJSON} className="hidden" />
          </label>
          <button type="button" onClick={() => setResetOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-300 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-semibold ml-auto">
            <RotateCcw className="w-3.5 h-3.5" /> Reset Application
          </button>
        </div>
        {backups.length > 0 && (
          <ul className="divide-y divide-[#E2E8F0] dark:divide-[#293548] text-xs pt-2">
            {backups.slice(0, 6).map((b) => (
              <li key={b.filename} className="py-2 flex items-center justify-between">
                <span className="font-mono-num truncate pr-2">{b.filename} ({(b.sizeBytes / 1024).toFixed(1)} KB)</span>
                <button type="button" onClick={() => handleRestoreFile(b.filename)} className="text-[#0EA5E9] font-medium hover:underline whitespace-nowrap">Restore</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Local Wi-Fi / Android Guide */}
      <section className={cardCls}>
        <div className="flex items-center gap-2"><Smartphone className="w-4 h-4 text-[#16A34A]" /><h2 className="text-sm font-semibold">Android Phone & Local Wi-Fi Access</h2></div>
        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
          Run FitTrack on your computer with <code className="font-mono-num">npm run dev</code> (binds to <code className="font-mono-num">0.0.0.0:3000</code>). On your Android phone connected to the same Wi-Fi, open <code className="font-mono-num">http://&lt;your-pc-ip&gt;:3000</code>. For full PWA offline installation and camera barcode scanning, serve over HTTPS (e.g., via Caddy, mkcert, or Tailscale HTTPS).
        </p>
      </section>

      <ConfirmDialog
        open={resetOpen}
        title="Reset FitTrack data?"
        description="A safety backup will be created automatically before restoring default sample data."
        confirmLabel="Reset Data"
        danger
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          setResetOpen(false);
          onResetAll();
        }}
      />
    </div>
  );
};
