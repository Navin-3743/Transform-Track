import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  createBackupFile,
  listBackups,
  loadDB,
  resetDB,
  restoreFromBackupFile,
  saveDB,
} from './server/db';
import {
  analyzeFoodPhoto,
  generateAIRecipe,
  getFitnessInsights,
  isAIAvailable,
} from './server/aiService';
import type { FitTrackDB } from './src/types/fittrack';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));

  // Ensure DB exists on startup
  loadDB();

  // ---- Health & Status ----
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiAvailable: isAIAvailable() });
  });

  // ---- Full State Sync ----
  app.get('/api/state', (_req, res) => {
    res.json(loadDB());
  });

  app.put('/api/state', (req, res) => {
    const incoming = req.body as FitTrackDB;
    if (!incoming || !incoming.profile || !incoming.goals) {
      res.status(400).json({ error: 'Invalid FitTrack payload.' });
      return;
    }
    const saved = saveDB(incoming);
    res.json({ ok: true, lastUpdated: saved.meta.lastUpdated });
  });

  // ---- Partial Section Update Helper ----
  const allowedSections: Array<keyof FitTrackDB> = [
    'profile',
    'goals',
    'customFoods',
    'favoriteFoodIds',
    'foodLogs',
    'recipes',
    'mealTemplates',
    'waterLogs',
    'weightLogs',
    'measurements',
    'progressPhotos',
    'workouts',
    'workoutTemplates',
    'sleepLogs',
    'stepLogs',
    'habits',
    'habitLogs',
    'mealPlans',
    'groceryItems',
    'settings',
  ];

  app.patch('/api/section/:section', (req, res) => {
    const section = req.params.section as keyof FitTrackDB;
    if (!allowedSections.includes(section)) {
      res.status(400).json({ error: `Unknown section: ${section}` });
      return;
    }
    const db = loadDB();
    (db as unknown as Record<string, unknown>)[section] = req.body.data;
    saveDB(db);
    res.json({ ok: true, section, lastUpdated: db.meta.lastUpdated });
  });

  // ---- Backup & Restore ----
  app.get('/api/backups', (_req, res) => {
    res.json({ backups: listBackups() });
  });

  app.post('/api/backups', (_req, res) => {
    try {
      const info = createBackupFile();
      res.json({ ok: true, backup: info });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Backup failed' });
    }
  });

  app.post('/api/backups/restore', (req, res) => {
    try {
      const { filename, data } = req.body ?? {};
      if (data && typeof data === 'object' && data.profile && data.goals) {
        const saved = saveDB(data as FitTrackDB);
        res.json({ ok: true, state: saved });
        return;
      }
      if (typeof filename === 'string' && filename.trim()) {
        const saved = restoreFromBackupFile(filename);
        res.json({ ok: true, state: saved });
        return;
      }
      res.status(400).json({ error: 'Provide a backup filename or JSON data.' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Restore failed' });
    }
  });

  app.post('/api/reset', (_req, res) => {
    const fresh = resetDB();
    res.json({ ok: true, state: fresh });
  });

  // ---- Barcode Lookup Proxy (OpenFoodFacts public API) ----
  app.get('/api/barcode/:code', async (req, res) => {
    const code = req.params.code.replace(/[^0-9]/g, '');
    if (!code || code.length < 6 || code.length > 18) {
      res.status(400).json({ error: 'Enter a valid numeric barcode (6–18 digits).' });
      return;
    }
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const r = await fetch(`https://world.openfoodfacts.org/api/v0/product/${code}.json`, {
        signal: controller.signal,
        headers: { 'User-Agent': 'FitTrack-Personal-Tracker/1.0' },
      });
      clearTimeout(timeout);
      if (!r.ok) {
        res.status(404).json({ error: 'Product lookup failed.' });
        return;
      }
      const json = (await r.json()) as {
        status: number;
        product?: {
          product_name?: string;
          brands?: string;
          nutriments?: Record<string, number>;
          serving_size?: string;
        };
      };
      if (json.status !== 1 || !json.product) {
        res.status(404).json({ error: 'Product not found in OpenFoodFacts database.' });
        return;
      }
      const n = json.product.nutriments || {};
      res.json({
        barcode: code,
        name: json.product.product_name || 'Packaged food',
        brand: json.product.brands || '',
        caloriesPer100g: Math.round(Number(n['energy-kcal_100g'] ?? n['energy-kcal'] ?? 0)),
        proteinPer100g: Math.round(Number(n.proteins_100g ?? 0) * 10) / 10,
        carbsPer100g: Math.round(Number(n.carbohydrates_100g ?? 0) * 10) / 10,
        fatPer100g: Math.round(Number(n.fat_100g ?? 0) * 10) / 10,
        fiberPer100g: Math.round(Number(n.fiber_100g ?? 0) * 10) / 10,
        sugarPer100g: Math.round(Number(n.sugars_100g ?? 0) * 10) / 10,
        sodiumMgPer100g: Math.round(Number(n.sodium_100g ?? 0) * 1000),
      });
    } catch {
      res.status(503).json({ error: 'Barcode database unreachable (offline or timeout).' });
    }
  });

  // ---- Optional Gemini AI Endpoints ----
  app.get('/api/ai/status', (_req, res) => {
    res.json({ available: isAIAvailable() });
  });

  app.post('/api/ai/photo', async (req, res) => {
    try {
      const { imageData, mimeType, notes } = req.body ?? {};
      if (!imageData || typeof imageData !== 'string') {
        res.status(400).json({ error: 'Missing image data.' });
        return;
      }
      const cleanBase64 = imageData.includes(',') ? imageData.split(',')[1] : imageData;
      const result = await analyzeFoodPhoto(cleanBase64, mimeType || 'image/jpeg', notes);
      res.json(result);
    } catch (err) {
      if (err instanceof Error && err.message === 'AI_NOT_CONFIGURED') {
        res.status(503).json({
          error: 'AI features are optional and currently unconfigured on the server.',
        });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Photo analysis failed.' });
    }
  });

  app.post('/api/ai/insights', async (req, res) => {
    try {
      const { prompt, contextSummary } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }
      const reply = await getFitnessInsights(prompt, String(contextSummary ?? ''));
      res.json({ reply });
    } catch (err) {
      if (err instanceof Error && err.message === 'AI_NOT_CONFIGURED') {
        res.status(503).json({
          error: 'AI features are optional and currently unconfigured on the server.',
        });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Insight request failed.' });
    }
  });

  app.post('/api/ai/recipe', async (req, res) => {
    try {
      const { prompt, dietaryPref } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'Recipe description is required.' });
        return;
      }
      const recipe = await generateAIRecipe(prompt, String(dietaryPref ?? 'veg and non-veg'));
      res.json(recipe);
    } catch (err) {
      if (err instanceof Error && err.message === 'AI_NOT_CONFIGURED') {
        res.status(503).json({
          error: 'AI features are optional and currently unconfigured on the server.',
        });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Recipe generation failed.' });
    }
  });

  // ---- Frontend Serving ----
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FitTrack server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
