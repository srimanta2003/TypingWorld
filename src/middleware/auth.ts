import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { ensureUserAccount, getEffectiveSubscription } from '../db/queries.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: {
    id: number;
    uid: string;
    email: string;
    role: string;
    isSuspended: boolean;
  };
  subscription?: {
    plan: string;
    status: string;
    billingCycle: string;
    provider: string;
    renewalDate: Date | null;
    expirationDate: Date | null;
    cancelAtPeriodEnd: boolean;
    isPro: boolean;
  };
}

function getAdminEmails(): Set<string> {
  const raw = process.env['ADMIN_EMAILS'] ?? '';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Missing token.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const email = (decoded.email ?? '').toLowerCase();
    const adminEmails = getAdminEmails();
    const isAdminEnv = email !== '' && adminEmails.has(email);
    const dbUser = await ensureUserAccount(decoded.uid, email, decoded.name ?? '', isAdminEnv);
    if (dbUser.isSuspended) {
      res.status(403).json({ error: 'This account has been suspended. Please contact support.' });
      return;
    }
    req.dbUser = dbUser;
    req.subscription = await getEffectiveSubscription(dbUser.id);
    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const email = (decoded.email ?? '').toLowerCase();
    const isAdminEnv = email !== '' && getAdminEmails().has(email);
    const dbUser = await ensureUserAccount(decoded.uid, email, decoded.name ?? '', isAdminEnv);
    if (!dbUser.isSuspended) {
      req.dbUser = dbUser;
      req.subscription = await getEffectiveSubscription(dbUser.id);
    }
  } catch {
    // Treat invalid optional token as guest
  }
  next();
}

export function requirePro(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.dbUser || !req.subscription?.isPro) {
    res.status(403).json({
      error: 'TypingWorld Pro is required for this feature.',
      code: 'PRO_REQUIRED',
    });
    return;
  }
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.dbUser || req.dbUser.role !== 'admin') {
    res.status(403).json({
      error: 'Administrator access required.',
      code: 'ADMIN_REQUIRED',
    });
    return;
  }
  next();
}
