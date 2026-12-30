import { jsPDF } from 'jspdf';
import type { FitTrackDB } from '../types/fittrack';
import { addDays } from './date';
import { calculateWorkoutVolume, computeWeightStats, sumFoodLogs } from './nutrition';

export function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportJSONBackup(db: FitTrackDB) {
  const date = new Date().toISOString().slice(0, 10);
  downloadFile(JSON.stringify(db, null, 2), `fittrack-backup-${date}.json`, 'application/json');
}

export function exportCSVReport(db: FitTrackDB, startDate: string, endDate: string) {
  const rows: string[][] = [
    ['Date', 'Meal', 'Food', 'Qty', 'Unit', 'Grams', 'Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Fiber (g)'],
  ];
  const filtered = db.foodLogs
    .filter((f) => f.date >= startDate && f.date <= endDate)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  for (const f of filtered) {
    rows.push([
      f.date,
      f.mealCategory,
      `"${f.foodName.replace(/"/g, '""')}"`,
      String(f.quantity),
      f.unit,
      String(f.gramsEquivalent),
      String(f.calories),
      String(f.proteinG),
      String(f.carbsG),
      String(f.fatG),
      String(f.fiberG),
    ]);
  }
  const csv = rows.map((r) => r.join(',')).join('\n');
  downloadFile(csv, `fittrack-food-log-${startDate}-to-${endDate}.csv`, 'text/csv;charset=utf-8;');
}

export function exportPDFReport(
  db: FitTrackDB,
  period: 'daily' | 'weekly' | 'monthly',
  anchorDate: string
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const days = period === 'daily' ? 1 : period === 'weekly' ? 7 : 30;
  const startDate = addDays(anchorDate, -(days - 1));
  const title =
    period === 'daily'
      ? `FitTrack Daily Report — ${anchorDate}`
      : period === 'weekly'
      ? `FitTrack Weekly Report — ${startDate} to ${anchorDate}`
      : `FitTrack Monthly Report — ${startDate} to ${anchorDate}`;

  const logs = db.foodLogs.filter((f) => f.date >= startDate && f.date <= anchorDate);
  const macros = sumFoodLogs(logs);
  const water = db.waterLogs
    .filter((w) => w.date >= startDate && w.date <= anchorDate)
    .reduce((s, w) => s + w.amountMl, 0);
  const workouts = db.workouts.filter((w) => w.date >= startDate && w.date <= anchorDate && !w.isRestDay);
  const totalVol = workouts.reduce((s, w) => s + calculateWorkoutVolume(w), 0);
  const steps = db.stepLogs
    .filter((s) => s.date >= startDate && s.date <= anchorDate)
    .reduce((sum, s) => sum + s.steps, 0);
  const sleeps = db.sleepLogs.filter((s) => s.date >= startDate && s.date <= anchorDate);
  const avgSleep = sleeps.length ? sleeps.reduce((s, x) => s + x.durationHours, 0) / sleeps.length : 0;
  const weightStats = computeWeightStats(db.weightLogs, db.profile.startingWeightKg, db.profile.targetWeightKg);

  // Header
  doc.setFillColor(22, 163, 74);
  doc.rect(0, 0, 595, 76, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('FitTrack', 40, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(title, 40, 56);

  let y = 110;
  doc.setTextColor(23, 32, 51);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Profile Summary', 40, y);
  y += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Name: ${db.profile.name}   |   Age: ${db.profile.age}   |   Height: ${db.profile.heightCm} cm   |   Current Weight: ${weightStats.current} kg   |   Goal: ${weightStats.target} kg`,
    40,
    y
  );
  y += 30;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`Key Metrics (${days} day${days > 1 ? 's' : ''})`, 40, y);
  y += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  const lines = [
    `Average Daily Calories: ${Math.round(macros.calories / days)} kcal (Target: ${db.goals.calories} kcal)`,
    `Average Daily Protein: ${(macros.proteinG / days).toFixed(1)} g (Target: ${db.goals.proteinG} g)`,
    `Average Daily Carbs: ${(macros.carbsG / days).toFixed(1)} g   |   Fat: ${(macros.fatG / days).toFixed(1)} g   |   Fiber: ${(macros.fiberG / days).toFixed(1)} g`,
    `Average Daily Water: ${Math.round(water / days)} ml (Target: ${db.goals.waterMl} ml)`,
    `Weight Change: Total lost ${weightStats.totalLost} kg   |   Weekly trend: ${weightStats.weeklyChange > 0 ? '+' : ''}${weightStats.weeklyChange} kg`,
    `Workouts Completed: ${workouts.length}   |   Total Volume: ${Math.round(totalVol).toLocaleString()} kg`,
    `Total Steps: ${steps.toLocaleString()}   |   Avg Daily Steps: ${Math.round(steps / days).toLocaleString()}`,
    `Average Sleep: ${avgSleep.toFixed(1)} hrs / night`,
  ];
  for (const line of lines) {
    doc.text(line, 40, y);
    y += 18;
  }

  y += 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Logged Food Entries (Latest 25)', 40, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);

  const sampleLogs = logs.slice(-25);
  if (sampleLogs.length === 0) {
    doc.text('No meals logged during this period.', 40, y);
  } else {
    for (const f of sampleLogs) {
      if (y > 770) {
        doc.addPage();
        y = 50;
      }
      doc.text(
        `${f.date}  ${f.time}  |  ${f.foodName.slice(0, 34)} (${f.quantity}${f.unit})  —  ${f.calories} kcal  |  P ${f.proteinG}g  C ${f.carbsG}g  F ${f.fatG}g`,
        40,
        y
      );
      y += 14;
    }
  }

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Generated locally by FitTrack. Nutrition values are approximate estimates for personal tracking.', 40, 810);
  doc.save(`fittrack-${period}-report-${anchorDate}.pdf`);
}
