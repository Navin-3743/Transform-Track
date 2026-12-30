import fs from 'fs';
import path from 'path';
import type { FitTrackDB } from '../src/types/fittrack';
import { createInitialDB } from './seedData';

const INSTANCE_DIR = path.resolve(process.cwd(), 'instance');
const BACKUP_DIR = path.resolve(process.cwd(), 'backups');
const DB_FILE = path.join(INSTANCE_DIR, 'fittrack-db.json');

let memoryCache: FitTrackDB | null = null;

function ensureDirs() {
  if (!fs.existsSync(INSTANCE_DIR)) fs.mkdirSync(INSTANCE_DIR, { recursive: true });
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

export function loadDB(): FitTrackDB {
  if (memoryCache) return memoryCache;
  ensureDirs();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as FitTrackDB;
      if (parsed && parsed.profile && parsed.goals && Array.isArray(parsed.foodLogs)) {
        memoryCache = parsed;
        return parsed;
      }
    } catch (err) {
      console.error('Failed to read existing database, creating backup copy:', err);
      const corruptPath = path.join(BACKUP_DIR, `corrupt-${Date.now()}.json`);
      fs.copyFileSync(DB_FILE, corruptPath);
    }
  }
  const initial = createInitialDB();
  saveDB(initial);
  return initial;
}

export function saveDB(db: FitTrackDB): FitTrackDB {
  ensureDirs();
  db.meta = {
    ...db.meta,
    lastUpdated: new Date().toISOString(),
  };
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
  memoryCache = db;
  return db;
}

export function createBackupFile(): { filename: string; path: string; sizeBytes: number; createdAt: string } {
  ensureDirs();
  const db = loadDB();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `fittrack-backup-${stamp}.json`;
  const target = path.join(BACKUP_DIR, filename);
  const content = JSON.stringify(db, null, 2);
  fs.writeFileSync(target, content, 'utf-8');
  return {
    filename,
    path: target,
    sizeBytes: Buffer.byteLength(content, 'utf-8'),
    createdAt: new Date().toISOString(),
  };
}

export function listBackups(): Array<{ filename: string; sizeBytes: number; createdAt: string }> {
  ensureDirs();
  const files = fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .reverse();
  return files.map((filename) => {
    const stat = fs.statSync(path.join(BACKUP_DIR, filename));
    return {
      filename,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString(),
    };
  });
}

export function restoreFromBackupFile(filename: string): FitTrackDB {
  ensureDirs();
  // Prevent path traversal
  const safeName = path.basename(filename);
  const target = path.join(BACKUP_DIR, safeName);
  if (!fs.existsSync(target)) {
    throw new Error('Backup file not found.');
  }
  const parsed = JSON.parse(fs.readFileSync(target, 'utf-8')) as FitTrackDB;
  if (!parsed || !parsed.profile || !parsed.goals) {
    throw new Error('Invalid backup structure.');
  }
  return saveDB(parsed);
}

export function resetDB(): FitTrackDB {
  createBackupFile();
  const fresh = createInitialDB();
  return saveDB(fresh);
}
