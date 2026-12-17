import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { config } from './config.js';
import { forbidden, unauthorized } from './errors.js';
import type { AuthUser } from './types.js';

export interface AuthResult {
  token: string;
  user: AuthUser;
}

export interface AuthService {
  login(email: string, password: string): Promise<AuthResult>;
  verify(token: string): Promise<AuthUser>;
}

function digest(value: string): Buffer {
  return crypto.createHash('sha256').update(value).digest();
}

function safeEqual(a: string, b: string): boolean {
  return crypto.timingSafeEqual(digest(a), digest(b));
}

/** Mode lokal/demo: kredensial dari .env, token JWT bertanda tangan HMAC. */
export class LocalAuthService implements AuthService {
  async login(email: string, password: string): Promise<AuthResult> {
    const emailOk = safeEqual(email.trim().toLowerCase(), config.local.adminEmail);
    const passwordOk = safeEqual(password, config.local.adminPassword);
    if (!emailOk || !passwordOk) throw unauthorized('Email atau password salah.');

    const user: AuthUser = {
      id: 'local-admin',
      email: config.local.adminEmail,
      name: 'Administrator',
      role: 'admin',
    };
    const token = jwt.sign({ sub: user.id, email: user.email, name: user.name, role: 'admin' }, config.local.jwtSecret, {
      expiresIn: '8h',
      issuer: 'edu-cloud-storage',
    });
    return { token, user };
  }

  async verify(token: string): Promise<AuthUser> {
    try {
      const payload = jwt.verify(token, config.local.jwtSecret, { issuer: 'edu-cloud-storage' });
      if (typeof payload === 'string' || payload.role !== 'admin') throw new Error('not admin');
      return {
        id: String(payload.sub ?? 'local-admin'),
        email: String(payload.email ?? config.local.adminEmail),
        name: String(payload.name ?? 'Administrator'),
        role: 'admin',
      };
    } catch {
      throw unauthorized();
    }
  }
}

/** Mode produksi: verifikasi akun lewat Supabase Auth, lalu cek peran administrator. */
export class SupabaseAuthService implements AuthService {
  private readonly anon;

  constructor() {
    this.anon = createClient(config.supabase.url, config.supabase.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  private toAdminUser(user: { id: string; email?: string; user_metadata?: Record<string, unknown>; app_metadata?: Record<string, unknown> }): AuthUser {
    const email = (user.email ?? '').toLowerCase();
    const role = String(user.app_metadata?.role ?? '').toLowerCase();
    const allowlisted = config.supabase.adminEmails.includes(email);
    if (role !== 'admin' && !allowlisted) {
      throw forbidden('Akun ini bukan administrator. Atur app_metadata.role = "admin" atau tambahkan email ke ADMIN_EMAILS.');
    }
    const metadataName = user.user_metadata?.full_name ?? user.user_metadata?.name;
    return {
      id: user.id,
      email,
      name: typeof metadataName === 'string' && metadataName.trim() ? metadataName : 'Administrator',
      role: 'admin',
    };
  }

  async login(email: string, password: string): Promise<AuthResult> {
    const { data, error } = await this.anon.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.session || !data.user) throw unauthorized('Email atau password salah.');
    const user = this.toAdminUser(data.user);
    return { token: data.session.access_token, user };
  }

  async verify(token: string): Promise<AuthUser> {
    const { data, error } = await this.anon.auth.getUser(token);
    if (error || !data.user) throw unauthorized();
    return this.toAdminUser(data.user);
  }
}

export function requireAuth(auth: AuthService) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const header = req.headers.authorization ?? '';
      const [scheme, token] = header.split(' ');
      if (scheme?.toLowerCase() !== 'bearer' || !token) throw unauthorized('Token autentikasi diperlukan.');
      req.user = await auth.verify(token);
      next();
    } catch (error) {
      next(error);
    }
  };
}
