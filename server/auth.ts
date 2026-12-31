import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Request, Response, NextFunction } from 'express';
import { loadDb } from './db';
import { ManagerPermissions, User, UserRole } from './types';

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  sid?: string;
  iat: number;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  authUser?: User;
  authSessionId?: string;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(user: Pick<User, 'id' | 'email' | 'role'>, sid?: string): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      role: user.role,
      sid,
      iat: nowSec,
      exp: nowSec + TOKEN_TTL_SECONDS,
    } satisfies AuthTokenPayload)
  );
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest()
  );
  return `${header}.${payload}.${signature}`;
}

export function verifyToken(token: string): AuthTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest()
    );
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(base64UrlDecode(payload).toString('utf-8')) as AuthTokenPayload;
    if (!decoded.sub || !decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function createPaymentSignature(orderId: string, amount: number, method: string): string {
  return crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${orderId}|${amount}|${method}`)
    .digest('hex');
}

export function verifyPaymentSignature(orderId: string, amount: number, method: string, provided: string): boolean {
  const expected = createPaymentSignature(orderId, amount, method);
  const a = Buffer.from(expected);
  const b = Buffer.from(String(provided || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function extractBearerAuth(req: Request): { user?: User; sid?: string } {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return {};
  const token = header.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) return {};
  const db = loadDb();
  const user = db.users.find((u) => u.id === payload.sub && u.active);
  return { user, sid: payload.sid };
}

export function extractBearerUser(req: Request): User | undefined {
  return extractBearerAuth(req).user;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const { user, sid } = extractBearerAuth(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.authUser = user;
  req.authSessionId = sid;
  next();
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const { user, sid } = extractBearerAuth(req);
  req.authUser = user;
  req.authSessionId = sid;
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const { user, sid } = extractBearerAuth(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }
    req.authUser = user;
    req.authSessionId = sid;
    next();
  };
}

export function hasManagerPermission(user: User, perm: keyof ManagerPermissions): boolean {
  if (user.role === 'admin') return true;
  if (user.role !== 'manager') return false;
  return Boolean(user.permissions?.[perm]);
}

export function requirePermission(perm: keyof ManagerPermissions) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const { user, sid } = extractBearerAuth(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!hasManagerPermission(user, perm)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    req.authUser = user;
    req.authSessionId = sid;
    next();
  };
}

export function hasAdminConfigured(): boolean {
  const db = loadDb();
  return Boolean(process.env.ADMIN_PASSCODE?.trim()) || db.users.some((u) => u.role === 'admin');
}

export function verifyConfiguredAdminPasscode(passcode: string): boolean {
  const configured = process.env.ADMIN_PASSCODE?.trim();
  if (!configured) return false;
  const a = Buffer.from(configured);
  const b = Buffer.from(passcode);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
