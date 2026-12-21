import * as crypto from 'node:crypto';
import type { AuthTokens, JwtPayload, ProviderProfile, User, UserRole } from '../../../../types/src/index.ts';
import { db, type OtpRecord } from '../../db/in-memory-db.ts';
import { EmailService } from '../notifications/email.service.ts';
import { GeospatialService } from '../providers/geospatial.service.ts';

export class AuthService {
  private static readonly JWT_SECRET = process.env.JWT_SECRET || 'radius-super-jwt-secret-key-2026';
  private static readonly JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'radius-super-refresh-secret-key-2026';
  private static readonly ACCESS_TOKEN_EXPIRY_SEC = 15 * 60;
  private static readonly REFRESH_TOKEN_EXPIRY_SEC = 7 * 24 * 60 * 60;

  public static hash(value: string): string {
    return crypto.createHash('sha256').update(`radius_salt_${value}`).digest('hex');
  }

  public static sendOtp(destination: string): { destination: string; expiresAt: Date; mockCode?: string } {
    const cleanDestination = destination.trim().toLowerCase();
    const isTest = process.env.NODE_ENV === 'test' || !process.env.TWILIO_ACCOUNT_SID;
    
    const code = isTest ? '123456' : Math.floor(100000 + Math.random() * 900000).toString();
    const hashedCode = this.hash(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const record: OtpRecord = {
      id: `otp-${Date.now()}`,
      destination: cleanDestination,
      hashedCode,
      expiresAt,
      attempts: 0,
      createdAt: new Date(),
    };

    db.otpRecords.set(cleanDestination, record);

    return {
      destination: cleanDestination,
      expiresAt,
      mockCode: isTest ? code : undefined,
    };
  }

  public static verifyOtp(
    destination: string,
    code: string,
    name?: string,
    role: UserRole = 'REQUESTER'
  ): AuthTokens {
    const cleanDestination = destination.trim().toLowerCase();
    const record = db.otpRecords.get(cleanDestination);

    if (!record) {
      throw new Error('No OTP request found for this destination');
    }

    if (new Date() > record.expiresAt) {
      db.otpRecords.delete(cleanDestination);
      throw new Error('OTP code has expired');
    }

    if (record.attempts >= 5) {
      db.otpRecords.delete(cleanDestination);
      throw new Error('Too many failed attempts. Please request a new OTP.');
    }

    const hashedInput = this.hash(code.trim());
    if (hashedInput !== record.hashedCode) {
      record.attempts += 1;
      throw new Error('Invalid OTP code');
    }

    db.otpRecords.delete(cleanDestination);

    let user: User | undefined;
    for (const u of db.users.values()) {
      if (u.email === cleanDestination || u.phone === cleanDestination) {
        user = u;
        break;
      }
    }

    if (!user) {
      const isEmail = cleanDestination.includes('@');
      user = {
        id: `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        role,
        name: name || (isEmail ? cleanDestination.split('@')[0] : 'Radius User'),
        phone: isEmail ? '+15550000000' : cleanDestination,
        email: isEmail ? cleanDestination : `${cleanDestination.replace(/[^0-9]/g, '')}@radius.local`,
        locale: 'en',
        createdAt: new Date().toISOString(),
      };
      db.users.set(user.id, user);
    }

    if (user.status === 'SUSPENDED') {
      throw new Error(`Account suspended${user.suspendedReason ? `: ${user.suspendedReason}` : ''}`);
    }

    const accessToken = this.signToken(
      { sub: user.id, role: user.role, email: user.email, phone: user.phone },
      this.ACCESS_TOKEN_EXPIRY_SEC,
      this.JWT_SECRET
    );

    const refreshToken = this.signToken(
      { sub: user.id, role: user.role },
      this.REFRESH_TOKEN_EXPIRY_SEC,
      this.JWT_REFRESH_SECRET
    );

    return {
      accessToken,
      refreshToken,
      user,
    };
  }

  public static refreshAccessToken(refreshToken: string): { accessToken: string } {
    const payload = this.verifyToken(refreshToken, this.JWT_REFRESH_SECRET);
    const user = db.users.get(payload.sub);
    if (!user) {
      throw new Error('User not found');
    }

    const accessToken = this.signToken(
      { sub: user.id, role: user.role, email: user.email, phone: user.phone },
      this.ACCESS_TOKEN_EXPIRY_SEC,
      this.JWT_SECRET
    );

    return { accessToken };
  }

  public static registerWithPassword(params: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: UserRole;
    primaryCategory?: string;
  }): AuthTokens {
    const cleanEmail = params.email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      throw new Error('Please enter a valid email address');
    }
    if (!params.name || params.name.trim().length < 2) {
      throw new Error('Please enter your full name');
    }
    if (!params.password || params.password.length < 6) {
      throw new Error('Password must be at least 6 characters');
    }

    for (const existing of db.users.values()) {
      if (existing.email.toLowerCase() === cleanEmail) {
        throw new Error('An account with this email already exists. Please sign in or reset your password.');
      }
    }

    const assignedRole: UserRole = params.role === 'PROVIDER' ? 'PROVIDER' : 'REQUESTER';
    const user: User = {
      id: `user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      role: assignedRole,
      name: params.name.trim(),
      phone: params.phone?.trim() || '',
      email: cleanEmail,
      passwordHash: this.hash(params.password),
      locale: 'en',
      createdAt: new Date().toISOString(),
    };
    db.users.set(user.id, user);

    // Auto-initialize a starter ProviderProfile for new Service Providers
    if (assignedRole === 'PROVIDER') {
      const defaultLoc = { latitude: 37.7749, longitude: -122.4194 };
      const starterProfile: ProviderProfile = {
        id: `prov-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        userId: user.id,
        bio: '',
        categories: params.primaryCategory ? [params.primaryCategory] : [],
        serviceRadiusKm: 20,
        citySlug: 'san-francisco',
        workingHours: {},
        licenses: [],
        verificationStatus: 'PENDING',
        ratingAvg: 0,
        ratingCount: 0,
        isFeatured: false,
        subscriptionPlan: 'PRO_BASIC',
        availabilityStatus: 'AVAILABLE_NOW',
        nextAvailableSlot: 'Available Now (~15 min)',
        responseTimeMinutes: 15,
        location: defaultLoc,
        approxZone: GeospatialService.computeApproximateZone(defaultLoc),
      };
      db.providerProfiles.set(starterProfile.id, starterProfile);
    }

    db.logAudit('USER_REGISTERED', 'USER', user.id, user.id, { email: cleanEmail, role: assignedRole });

    const accessToken = this.signToken(
      { sub: user.id, role: user.role, email: user.email, phone: user.phone },
      this.ACCESS_TOKEN_EXPIRY_SEC,
      this.JWT_SECRET
    );
    const refreshToken = this.signToken(
      { sub: user.id, role: user.role },
      this.REFRESH_TOKEN_EXPIRY_SEC,
      this.JWT_REFRESH_SECRET
    );

    const { passwordHash: _ph, ...safeUser } = user;
    return { accessToken, refreshToken, user: safeUser as User };
  }

  public static loginWithPassword(params: { email: string; password: string }): AuthTokens {
    const cleanEmail = params.email.trim().toLowerCase();
    let found: User | undefined;
    for (const u of db.users.values()) {
      if (u.email.toLowerCase() === cleanEmail || u.phone === cleanEmail) {
        found = u;
        break;
      }
    }
    if (!found || !found.passwordHash) {
      throw new Error('Invalid email or password');
    }

    if (this.hash(params.password) !== found.passwordHash) {
      throw new Error('Invalid email or password');
    }

    if (found.status === 'SUSPENDED') {
      throw new Error(`Account suspended${found.suspendedReason ? `: ${found.suspendedReason}` : ''}`);
    }

    const accessToken = this.signToken(
      { sub: found.id, role: found.role, email: found.email, phone: found.phone },
      this.ACCESS_TOKEN_EXPIRY_SEC,
      this.JWT_SECRET
    );
    const refreshToken = this.signToken(
      { sub: found.id, role: found.role },
      this.REFRESH_TOKEN_EXPIRY_SEC,
      this.JWT_REFRESH_SECRET
    );

    const { passwordHash: _ph, ...safeUser } = found;
    return { accessToken, refreshToken, user: safeUser as User };
  }

  public static async requestPasswordReset(destination: string): Promise<{
    destination: string;
    expiresAt: Date;
    emailSent: boolean;
    deliveryMethod: 'resend' | 'sendgrid' | 'test_mode';
    mockCode?: string;
  }> {
    const cleanDest = destination.trim().toLowerCase();
    let found: User | undefined;
    for (const u of db.users.values()) {
      if (u.email.toLowerCase() === cleanDest || (u.phone && u.phone.toLowerCase() === cleanDest)) {
        found = u;
        break;
      }
    }
    if (!found) {
      throw new Error('No account found with that email address');
    }

    const emailConfigured = EmailService.isConfigured();
    const code = emailConfigured
      ? Math.floor(100000 + Math.random() * 900000).toString()
      : '123456';
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const record: OtpRecord = {
      id: `reset-${Date.now()}`,
      destination: found.email.toLowerCase(),
      hashedCode: this.hash(code),
      expiresAt,
      attempts: 0,
      createdAt: new Date(),
    };

    // Store under both entered destination and canonical email so reset works smoothly
    db.otpRecords.set(`reset:${cleanDest}`, record);
    db.otpRecords.set(`reset:${found.email.toLowerCase()}`, record);

    const delivery = await EmailService.sendPasswordResetEmail({
      to: found.email,
      name: found.name,
      code,
      expiresMinutes: 10,
    });

    return {
      destination: found.email,
      expiresAt,
      emailSent: delivery.sent,
      deliveryMethod: delivery.provider,
      mockCode: delivery.sent ? undefined : code,
    };
  }

  public static resetPassword(params: {
    destination: string;
    code: string;
    newPassword: string;
  }): { reset: boolean } {
    const cleanDest = params.destination.trim().toLowerCase();
    if (!params.newPassword || params.newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters');
    }

    const key = `reset:${cleanDest}`;
    const record = db.otpRecords.get(key);
    if (!record) {
      throw new Error('No password reset request found. Please request a new code.');
    }
    if (new Date() > record.expiresAt) {
      db.otpRecords.delete(key);
      throw new Error('Reset code has expired');
    }
    if (record.attempts >= 5) {
      db.otpRecords.delete(key);
      throw new Error('Too many failed attempts. Please request a new reset code.');
    }
    if (this.hash(params.code.trim()) !== record.hashedCode) {
      record.attempts += 1;
      throw new Error('Invalid reset code');
    }

    db.otpRecords.delete(key);

    let found: User | undefined;
    for (const u of db.users.values()) {
      if (u.email.toLowerCase() === cleanDest || u.phone === cleanDest) {
        found = u;
        break;
      }
    }
    if (!found) {
      throw new Error('Account not found');
    }

    found.passwordHash = this.hash(params.newPassword);
    db.users.set(found.id, found);
    db.logAudit('PASSWORD_RESET', 'USER', found.id, found.id, { destination: cleanDest });
    return { reset: true };
  }

  public static sanitizeContactDetails(
    user: Partial<User>,
    isAuthorizedToViewContact: boolean
  ): Partial<User> {
    if (isAuthorizedToViewContact) {
      return { ...user };
    }

    return {
      id: user.id,
      name: user.name,
      role: user.role,
      locale: user.locale,
      createdAt: user.createdAt,
      phone: undefined,
      email: undefined,
    };
  }

  private static signToken(payload: JwtPayload, expiresInSec: number, secret: string): string {
    const header = { alg: 'HS256', typ: 'JWT' };
    const exp = Math.floor(Date.now() / 1000) + expiresInSec;
    const fullPayload = { ...payload, exp, iat: Math.floor(Date.now() / 1000) };

    const b64Header = Buffer.from(JSON.stringify(header)).toString('base64url');
    const b64Payload = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`${b64Header}.${b64Payload}`)
      .digest('base64url');

    return `${b64Header}.${b64Payload}.${signature}`;
  }

  public static verifyToken(token: string, secret: string = this.JWT_SECRET): JwtPayload {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new Error('Malformed token');
    }

    const [b64Header, b64Payload, signature] = parts;
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(`${b64Header}.${b64Payload}`)
      .digest('base64url');

    if (signature !== expectedSig) {
      throw new Error('Invalid signature');
    }

    const payload = JSON.parse(Buffer.from(b64Payload, 'base64url').toString('utf8'));
    if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) {
      throw new Error('Token has expired');
    }

    return payload as JwtPayload;
  }
}
