import { createHash, randomUUID } from 'node:crypto';
import { Firestore, Timestamp } from 'firebase-admin/firestore';
import type { AiEndpointCategory, AiSecurityConfig } from './aiSecurityConfig';

const DAY_MS = 24 * 60 * 60 * 1000;

export type AiProtectionErrorCode =
  | 'RATE_LIMITED'
  | 'QUOTA_EXCEEDED'
  | 'CONCURRENT_LIMIT'
  | 'AI_PROTECTION_UNAVAILABLE';

export class AiProtectionError extends Error {
  constructor(
    readonly code: AiProtectionErrorCode,
    message: string,
    readonly retryAfterSeconds: number,
    readonly category?: AiEndpointCategory,
    readonly status = 429,
  ) {
    super(message);
    this.name = 'AiProtectionError';
  }
}

export interface AiUsageReservation {
  release(actualAttempts?: number): Promise<void>;
}

interface LeaseRecord {
  expiresAtMs: number;
}

interface UsageWindow {
  startedAtMs: number;
  requests: number;
}

function utcDayStart(nowMs: number): number {
  const now = new Date(nowMs);
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

function dayKey(dayStartMs: number): string {
  return new Date(dayStartMs).toISOString().slice(0, 10);
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readWindow(value: unknown, nowMs: number, windowMs: number): UsageWindow {
  const current = asRecord(value);
  const startedAtMs =
    typeof current.startedAtMs === 'number' &&
    nowMs >= current.startedAtMs &&
    nowMs - current.startedAtMs < windowMs
      ? current.startedAtMs
      : nowMs;
  const requests = startedAtMs === current.startedAtMs && typeof current.requests === 'number'
    ? current.requests
    : 0;
  return { startedAtMs, requests };
}

function readLeases(value: unknown, nowMs: number): Record<string, LeaseRecord> {
  return Object.fromEntries(
    Object.entries(asRecord(value)).filter(
      ([, lease]) =>
        typeof lease === 'object' &&
        lease !== null &&
        typeof (lease as LeaseRecord).expiresAtMs === 'number' &&
        (lease as LeaseRecord).expiresAtMs > nowMs,
    ),
  ) as Record<string, LeaseRecord>;
}

function retrySeconds(untilMs: number, nowMs: number): number {
  return Math.max(1, Math.ceil((untilMs - nowMs) / 1000));
}

export class AiAbuseService {
  private readonly dailyCollection = 'aiUsageDaily';
  private readonly leaseCollection = 'aiConcurrencyLeases';

  constructor(
    private readonly db: Firestore,
    private readonly config: AiSecurityConfig,
    private readonly now: () => number = Date.now,
  ) {}

  async reserve(userId: string, category: AiEndpointCategory): Promise<AiUsageReservation> {
    const userKey = createHash('sha256').update(userId).digest('hex');
    const requestId = randomUUID();
    const dailyStartMs = utcDayStart(this.now());
    const day = dayKey(dailyStartMs);
    const userDailyRef = this.db.collection(this.dailyCollection).doc(`user_${day}_${userKey}`);
    const globalDailyRef = this.db.collection(this.dailyCollection).doc(`global_${day}`);
    const userLeaseRef = this.db.collection(this.leaseCollection).doc(`user_${userKey}`);
    const globalLeaseRef = this.db.collection(this.leaseCollection).doc('global');
    const endpoint = this.config.endpoints[category];
    const maxUnitsPerRequest = endpoint.unitsPerRequest * (this.config.geminiMaxRetries + 1);
    const baseUnitsPerRequest = endpoint.unitsPerRequest;
    const expiresAt = Timestamp.fromMillis(
      dailyStartMs + DAY_MS + this.config.dailyUsageRetentionDays * DAY_MS,
    );

    try {
      await this.db.runTransaction(async (transaction) => {
        const nowMs = this.now();
        const [userDailySnapshot, globalDailySnapshot, userLeaseSnapshot, globalLeaseSnapshot] =
          await Promise.all([
            transaction.get(userDailyRef),
            transaction.get(globalDailyRef),
            transaction.get(userLeaseRef),
            transaction.get(globalLeaseRef),
          ]);

        const userDaily = userDailySnapshot.data() || {};
        const globalDaily = globalDailySnapshot.data() || {};
        const windows = asRecord(userDaily.windows);
        const userWindow = readWindow(windows[category], nowMs, this.config.windowMs);
        const globalWindow = readWindow(globalDaily.window, nowMs, this.config.windowMs);
        const nextDayMs = dailyStartMs + DAY_MS;

        if (userWindow.requests >= endpoint.requestsPerWindow) {
          throw new AiProtectionError(
            'RATE_LIMITED',
            'Too many requests. Please try again shortly.',
            retrySeconds(userWindow.startedAtMs + this.config.windowMs, nowMs),
            category,
          );
        }
        if (globalWindow.requests >= this.config.globalRequestsPerWindow) {
          throw new AiProtectionError(
            'RATE_LIMITED',
            'AI generation is temporarily busy. Please try again shortly.',
            retrySeconds(globalWindow.startedAtMs + this.config.windowMs, nowMs),
            category,
          );
        }

        const userDailyUnits =
          typeof userDaily.units === 'number' ? userDaily.units : 0;
        const globalDailyUnits =
          typeof globalDaily.units === 'number' ? globalDaily.units : 0;
        if (userDailyUnits + maxUnitsPerRequest > this.config.userDailyUnits) {
          throw new AiProtectionError(
            'QUOTA_EXCEEDED',
            'Your AI generation limit has been reached. Please try again later.',
            retrySeconds(nextDayMs, nowMs),
            category,
          );
        }
        if (globalDailyUnits + maxUnitsPerRequest > this.config.globalDailyUnits) {
          throw new AiProtectionError(
            'QUOTA_EXCEEDED',
            'AI generation is temporarily unavailable. Please try again later.',
            retrySeconds(nextDayMs, nowMs),
            category,
          );
        }

        const userLeases = readLeases(userLeaseSnapshot.data()?.leases, nowMs);
        const globalLeases = readLeases(globalLeaseSnapshot.data()?.leases, nowMs);
        if (Object.keys(userLeases).length >= this.config.userConcurrency) {
          const nextRelease = Math.min(...Object.values(userLeases).map((lease) => lease.expiresAtMs));
          throw new AiProtectionError(
            'CONCURRENT_LIMIT',
            'Another generation request is already in progress.',
            retrySeconds(nextRelease, nowMs),
            category,
          );
        }
        if (Object.keys(globalLeases).length >= this.config.globalConcurrency) {
          const nextRelease = Math.min(...Object.values(globalLeases).map((lease) => lease.expiresAtMs));
          throw new AiProtectionError(
            'CONCURRENT_LIMIT',
            'AI generation is temporarily busy. Please try again shortly.',
            retrySeconds(nextRelease, nowMs),
            category,
          );
        }

        const leaseExpiresAtMs =
          nowMs +
          this.config.geminiTimeoutMs * (this.config.geminiMaxRetries + 1) +
          10000;
        const userLeaseMap = { ...userLeases, [requestId]: { expiresAtMs: leaseExpiresAtMs } };
        const globalLeaseMap = { ...globalLeases, [requestId]: { expiresAtMs: leaseExpiresAtMs } };
        const nextWindows = {
          ...windows,
          [category]: { ...userWindow, requests: userWindow.requests + 1 },
        };

        transaction.set(userDailyRef, {
          windows: nextWindows,
          units: userDailyUnits + maxUnitsPerRequest,
          expiresAt,
          updatedAt: Timestamp.fromMillis(nowMs),
        });
        transaction.set(globalDailyRef, {
          window: { ...globalWindow, requests: globalWindow.requests + 1 },
          units: globalDailyUnits + maxUnitsPerRequest,
          expiresAt,
          updatedAt: Timestamp.fromMillis(nowMs),
        });
        transaction.set(userLeaseRef, {
          leases: userLeaseMap,
          expiresAt: Timestamp.fromMillis(leaseExpiresAtMs),
        });
        transaction.set(globalLeaseRef, {
          leases: globalLeaseMap,
          expiresAt: Timestamp.fromMillis(leaseExpiresAtMs),
        });
      });
    } catch (error) {
      if (error instanceof AiProtectionError) throw error;
      throw new AiProtectionError(
        'AI_PROTECTION_UNAVAILABLE',
        'AI request controls are temporarily unavailable. Please try again later.',
        30,
        category,
        503,
      );
    }

    let released = false;
    return {
      release: async (actualAttempts?: number) => {
        if (released) return;
        released = true;

        const attemptsUsed = Math.max(1, Math.min(actualAttempts ?? (this.config.geminiMaxRetries + 1), this.config.geminiMaxRetries + 1));
        const unitsToRefund = maxUnitsPerRequest - attemptsUsed * baseUnitsPerRequest;

        await this.db.runTransaction(async (transaction) => {
          const [userSnapshot, globalSnapshot, userDailySnapshot, globalDailySnapshot] = await Promise.all([
            transaction.get(userLeaseRef),
            transaction.get(globalLeaseRef),
            transaction.get(userDailyRef),
            transaction.get(globalDailyRef),
          ]);
          const nowMs = this.now();
          const userLeases = readLeases(userSnapshot.data()?.leases, nowMs);
          const globalLeases = readLeases(globalSnapshot.data()?.leases, nowMs);
          delete userLeases[requestId];
          delete globalLeases[requestId];

          if (Object.keys(userLeases).length === 0) {
            transaction.delete(userLeaseRef);
          } else {
            transaction.set(userLeaseRef, {
              leases: userLeases,
              expiresAt: Timestamp.fromMillis(
                Math.max(...Object.values(userLeases).map((lease) => lease.expiresAtMs)),
              ),
            });
          }
          if (Object.keys(globalLeases).length === 0) {
            transaction.delete(globalLeaseRef);
          } else {
            transaction.set(globalLeaseRef, {
              leases: globalLeases,
              expiresAt: Timestamp.fromMillis(
                Math.max(...Object.values(globalLeases).map((lease) => lease.expiresAtMs)),
              ),
            });
          }

          if (unitsToRefund > 0) {
            const userDaily = userDailySnapshot.data() || {};
            const globalDaily = globalDailySnapshot.data() || {};
            const currentUserUnits = typeof userDaily.units === 'number' ? userDaily.units : 0;
            const currentGlobalUnits = typeof globalDaily.units === 'number' ? globalDaily.units : 0;
            const refundedUserUnits = Math.max(0, currentUserUnits - unitsToRefund);
            const refundedGlobalUnits = Math.max(0, currentGlobalUnits - unitsToRefund);

            transaction.set(userDailyRef, {
              ...userDaily,
              units: refundedUserUnits,
              updatedAt: Timestamp.fromMillis(nowMs),
            });
            transaction.set(globalDailyRef, {
              ...globalDaily,
              units: refundedGlobalUnits,
              updatedAt: Timestamp.fromMillis(nowMs),
            });
          }
        });
      },
    };
  }
}
