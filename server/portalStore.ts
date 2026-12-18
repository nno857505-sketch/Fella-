import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface PortalNewsOverride {
  id: string;
  category: string;
  dateLabel: string;
  title: string;
  body: string;
}

export interface StaffOverride {
  shortBio?: string;
  fullBiography?: string[];
  featuredCaption?: string;
  photoUrl?: string;
}

export interface BellSlot {
  pair: string;
  time: string;
  breakNote: string;
}

export interface GroupScheduleItem {
  id: string;
  groupName: string;
  specialty: string;
  curator: string;
  room: string;
  mondayToFriday: string;
}

export interface AdmissionApplication {
  id: string;
  fullName: string;
  phone: string;
  programTitle: string;
  educationBase: 'После 9 класса' | 'После 11 класса';
  comment: string;
  status: 'Новая' | 'Приглашён' | 'Зачислен' | 'Архив';
  createdAt: string;
}

export interface PortalStoreData {
  defaultGithubRepo: string;
  news: PortalNewsOverride[] | null;
  staffOverrides: Record<string, StaffOverride>;
  bellSchedule: BellSlot[] | null;
  groupSchedules: GroupScheduleItem[] | null;
  admissions: AdmissionApplication[];
}

interface AdminAuthFile {
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

interface AdminSession {
  expiresAt: number;
}

const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_ADMIN_SESSIONS = 200;

const globalAdminStore = globalThis as typeof globalThis & {
  __lyceumAdminSessions?: Map<string, AdminSession>;
};
const adminSessions = (globalAdminStore.__lyceumAdminSessions ??= new Map());

function getDataDir(): string {
  return path.resolve(process.cwd(), 'data');
}

function getStorePath(): string {
  const dir = getDataDir();
  const target = path.resolve(dir, 'portal-store.json');
  if (!target.startsWith(dir + path.sep)) {
    throw new Error('Invalid store path');
  }
  return target;
}

function getAuthPath(): string {
  const dir = getDataDir();
  const target = path.resolve(dir, 'admin-auth.json');
  if (!target.startsWith(dir + path.sep)) {
    throw new Error('Invalid auth path');
  }
  return target;
}

const DEFAULT_STORE: PortalStoreData = {
  defaultGithubRepo: 'begzatboom-svg/My--first-',
  news: null,
  staffOverrides: {},
  bellSchedule: null,
  groupSchedules: null,
  admissions: [],
};

export function sanitizeHttpOrLocalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export async function readPortalStore(): Promise<PortalStoreData> {
  try {
    const raw = await fs.readFile(getStorePath(), 'utf8');
    const parsed = JSON.parse(raw) as Partial<PortalStoreData>;
    return {
      defaultGithubRepo: typeof parsed.defaultGithubRepo === 'string' ? parsed.defaultGithubRepo : '',
      news: Array.isArray(parsed.news) ? parsed.news : null,
      staffOverrides:
        parsed.staffOverrides && typeof parsed.staffOverrides === 'object'
          ? parsed.staffOverrides
          : {},
      bellSchedule: Array.isArray(parsed.bellSchedule) ? parsed.bellSchedule : null,
      groupSchedules: Array.isArray(parsed.groupSchedules) ? parsed.groupSchedules : null,
      admissions: Array.isArray(parsed.admissions) ? parsed.admissions : [],
    };
  } catch {
    return { ...DEFAULT_STORE };
  }
}

export async function writePortalStore(next: PortalStoreData): Promise<void> {
  const dir = getDataDir();
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(getStorePath(), JSON.stringify(next, null, 2), 'utf8');
}

export async function getAdminAuthStatus(): Promise<{
  hasEnvPasscode: boolean;
  isClaimed: boolean;
}> {
  const envPass = (process.env['ADMIN_PASSCODE'] || '').trim();
  if (envPass.length > 0) {
    return { hasEnvPasscode: true, isClaimed: true };
  }
  try {
    await fs.access(getAuthPath());
    return { hasEnvPasscode: false, isClaimed: true };
  } catch {
    return { hasEnvPasscode: false, isClaimed: false };
  }
}

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

export async function claimAdminPassword(password: string): Promise<boolean> {
  const status = await getAdminAuthStatus();
  if (status.hasEnvPasscode || status.isClaimed) {
    return false;
  }
  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = hashPasswordScrypt(password, saltHex);
  const dir = getDataDir();
  await fs.mkdir(dir, { recursive: true });
  const payload: AdminAuthFile = {
    saltHex,
    hashHex,
    createdAt: new Date().toISOString(),
  };
  await fs.writeFile(getAuthPath(), JSON.stringify(payload, null, 2), {
    encoding: 'utf8',
    flag: 'wx',
  });
  return true;
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  const envPass = (process.env['ADMIN_PASSCODE'] || '').trim();
  if (envPass.length > 0) {
    const a = Buffer.from(password, 'utf8');
    const b = Buffer.from(envPass, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  try {
    const raw = await fs.readFile(getAuthPath(), 'utf8');
    const auth = JSON.parse(raw) as AdminAuthFile;
    if (!auth.saltHex || !auth.hashHex) return false;
    const candidateHex = hashPasswordScrypt(password, auth.saltHex);
    const a = Buffer.from(candidateHex, 'hex');
    const b = Buffer.from(auth.hashHex, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function createAdminSession(): string {
  const now = Date.now();
  for (const [k, v] of adminSessions.entries()) {
    if (v.expiresAt <= now) adminSessions.delete(k);
  }
  while (adminSessions.size >= MAX_ADMIN_SESSIONS) {
    const oldest = adminSessions.keys().next().value;
    if (!oldest) break;
    adminSessions.delete(oldest);
  }
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, { expiresAt: now + ADMIN_SESSION_TTL_MS });
  return token;
}

export function isValidAdminToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  if (!token) return false;
  const entry = adminSessions.get(token);
  if (!entry) return false;
  if (entry.expiresAt <= Date.now()) {
    adminSessions.delete(token);
    return false;
  }
  return true;
}

export function revokeAdminToken(authHeader: string | undefined): void {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return;
  const token = authHeader.slice(7).trim();
  if (token) adminSessions.delete(token);
}
