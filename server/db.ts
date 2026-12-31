import fs from 'fs';
import path from 'path';
import { RoyalDatabase } from './types';
import { createInitialDatabase, SEED_PRODUCTS, SEED_LENS_PACKAGES, SEED_COUPONS, SEED_STORES, SEED_BANNERS, SEED_FLASH_SALES } from './seedData';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'royal-optical.json');

let memoryDb: RoyalDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function ensureDirectories(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function loadDb(): RoyalDatabase {
  if (memoryDb) return memoryDb;
  ensureDirectories();
  if (!fs.existsSync(DB_FILE)) {
    memoryDb = createInitialDatabase();
    persistSync(memoryDb);
    return memoryDb;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<RoyalDatabase>;
    const defaults = createInitialDatabase();
    memoryDb = {
      users: Array.isArray(parsed.users) ? parsed.users : defaults.users,
      products: Array.isArray(parsed.products) && parsed.products.length > 0 ? parsed.products : SEED_PRODUCTS,
      lensPackages: Array.isArray(parsed.lensPackages) && parsed.lensPackages.length > 0 ? parsed.lensPackages : SEED_LENS_PACKAGES,
      carts: parsed.carts && typeof parsed.carts === 'object' ? parsed.carts : {},
      prescriptions: Array.isArray(parsed.prescriptions) ? parsed.prescriptions : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : defaults.reviews,
      coupons: Array.isArray(parsed.coupons) && parsed.coupons.length > 0 ? parsed.coupons : SEED_COUPONS,
      stores: Array.isArray(parsed.stores) && parsed.stores.length > 0 ? parsed.stores : SEED_STORES,
      appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
      supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : [],
      newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
      banners: Array.isArray(parsed.banners) && parsed.banners.length > 0 ? parsed.banners : SEED_BANNERS,
      giftCards: Array.isArray(parsed.giftCards) ? parsed.giftCards : defaults.giftCards,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      flashSales: Array.isArray(parsed.flashSales) && parsed.flashSales.length > 0 ? parsed.flashSales : SEED_FLASH_SALES,
      passwordResets: Array.isArray(parsed.passwordResets) ? parsed.passwordResets : [],
      activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
      authSessions: Array.isArray(parsed.authSessions) ? parsed.authSessions : [],
    };
    return memoryDb;
  } catch {
    memoryDb = createInitialDatabase();
    persistSync(memoryDb);
    return memoryDb;
  }
}

function persistSync(db: RoyalDatabase): void {
  ensureDirectories();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function saveDb(): Promise<void> {
  const db = loadDb();
  const snapshot = JSON.stringify(db, null, 2);
  writeQueue = writeQueue.then(async () => {
    ensureDirectories();
    const tmpFile = `${DB_FILE}.${Date.now()}.tmp`;
    await fs.promises.writeFile(tmpFile, snapshot, 'utf-8');
    await fs.promises.rename(tmpFile, DB_FILE);
  });
  return writeQueue;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function sanitizeUser(user: import('./types').User) {
  const { passwordHash, ...safe } = user;
  void passwordHash;
  return safe;
}

export function recordActivity(entry: Omit<import('./types').ActivityLog, 'id' | 'timestamp'>): void {
  const db = loadDb();
  db.activityLogs.unshift({
    id: generateId('act'),
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (db.activityLogs.length > 500) {
    db.activityLogs = db.activityLogs.slice(0, 500);
  }
}
