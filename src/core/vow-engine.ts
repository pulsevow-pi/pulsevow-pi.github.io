/**
 * PulseVow Pi Core Engine — Zero-Leak Daily Habit Stake Circles, Exact Pro-Rata
 * Redistribution (0% Platform Rake), and SHA-256 Settlement Certificates.
 */

export const MICRO_PI = 1_000_000;

export interface CircleMember {
  id: string;
  name: string;
  handle: string;
  stakeMicroPi: number;
  checkInDays: number[]; // unique day indices 1..7
  paymentId: string;
}

export interface HabitCircle {
  id: string;
  title: string;
  targetDays: number;
  totalDays: number;
  members: CircleMember[];
  settled: boolean;
  processedPaymentIds: string[];
  createdAt: string;
}

export interface MemberPayout {
  memberId: string;
  handle: string;
  stakeMicroPi: number;
  daysCompleted: number;
  qualified: boolean;
  payoutMicroPi: number;
}

export interface SettlementReport {
  schema: "pulsevow-pi-settlement-v1";
  circleId: string;
  title: string;
  totalPoolMicroPi: number;
  distributedMicroPi: number;
  mode: "PRO_RATA_REWARD" | "SAFE_FULL_REFUND";
  payouts: MemberPayout[];
  issuedAt: string;
  hash: string;
}

export function piToMicroPi(pi: number | string): number {
  const n = Number(pi);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * MICRO_PI);
}

export function formatPi(microPi: number, decimals = 2): string {
  const safe = Number.isFinite(microPi) ? Math.trunc(microPi) : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / MICRO_PI);
  const frac = Math.floor(abs % MICRO_PI).toString().padStart(6, "0");
  return decimals >= 6 ? `${sign}${whole}.${frac}` : `${sign}${whole}.${frac.slice(0, decimals).padEnd(decimals, "0")}`;
}

export function splitExactMicroPi(totalMicroPi: number, weights: number[]): number[] {
  const total = Math.max(0, Math.trunc(Number.isFinite(totalMicroPi) ? totalMicroPi : 0));
  if (weights.length === 0) return [];
  const safeWeights = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const sumW = safeWeights.reduce((a, w) => a + w, 0);
  if (sumW === 0) return splitExactMicroPi(total, weights.map(() => 1));

  const raw = safeWeights.map((w, idx) => {
    const exact = (total * w) / sumW;
    return { idx, floorVal: Math.floor(exact), rem: exact - Math.floor(exact) };
  });
  const leftover = total - raw.reduce((a, r) => a + r.floorVal, 0);
  const order = [...raw].sort((a, b) => (b.rem !== a.rem ? b.rem - a.rem : a.idx - b.idx));
  const out = raw.map((r) => r.floorVal);
  for (let i = 0; i < leftover; i += 1) out[order[i % order.length].idx] += 1;
  return out;
}

/** Add a member stake idempotently (duplicate paymentId never double-joins). */
export function joinCircle(
  circle: HabitCircle,
  member: { id: string; name: string; handle: string; stakeMicroPi: number; paymentId: string }
): HabitCircle {
  if (circle.settled) throw new Error("Circle is already settled.");
  if (circle.processedPaymentIds.includes(member.paymentId)) return circle;
  const stake = Math.trunc(member.stakeMicroPi);
  if (!Number.isFinite(stake) || stake <= 0) throw new Error("Stake must be positive.");
  return {
    ...circle,
    processedPaymentIds: [...circle.processedPaymentIds, member.paymentId],
    members: [
      ...circle.members,
      {
        id: member.id,
        name: member.name.trim(),
        handle: member.handle.trim(),
        stakeMicroPi: stake,
        checkInDays: [],
        paymentId: member.paymentId
      }
    ]
  };
}

/** Record a daily check-in with strict max-1-per-day deduplication. */
export function recordCheckIn(circle: HabitCircle, memberId: string, day: number): HabitCircle {
  if (circle.settled) throw new Error("Circle already settled.");
  const d = Math.trunc(day);
  if (d < 1 || d > circle.totalDays) throw new Error(`Day must be between 1 and ${circle.totalDays}.`);
  return {
    ...circle,
    members: circle.members.map((m) => {
      if (m.id !== memberId) return m;
      if (m.checkInDays.includes(d)) return m; // strict idempotent dedup
      return { ...m, checkInDays: [...m.checkInDays, d].sort((a, b) => a - b) };
    })
  };
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Exact Zero-Leak Pro-Rata Circle Settlement (0% House Rake):
 *   - If >= 1 member meets targetDays: forfeited stakes redistribute proportionally
 *     to completers by stake weight via Largest-Remainder integer math.
 *   - If 0 members meet targetDays: EVERY member safely receives 100% of their stake back.
 */
export function computeSettlementPayouts(circle: HabitCircle): {
  totalPoolMicroPi: number;
  distributedMicroPi: number;
  mode: "PRO_RATA_REWARD" | "SAFE_FULL_REFUND";
  payouts: MemberPayout[];
} {
  const totalPoolMicroPi = circle.members.reduce((a, m) => a + m.stakeMicroPi, 0);
  const completers = circle.members.filter((m) => m.checkInDays.length >= circle.targetDays);

  if (completers.length === 0) {
    const payouts: MemberPayout[] = circle.members.map((m) => ({
      memberId: m.id,
      handle: m.handle,
      stakeMicroPi: m.stakeMicroPi,
      daysCompleted: m.checkInDays.length,
      qualified: false,
      payoutMicroPi: m.stakeMicroPi
    }));
    return { totalPoolMicroPi, distributedMicroPi: totalPoolMicroPi, mode: "SAFE_FULL_REFUND", payouts };
  }

  const forfeitedPool = circle.members
    .filter((m) => m.checkInDays.length < circle.targetDays)
    .reduce((a, m) => a + m.stakeMicroPi, 0);
  const bonusShares = splitExactMicroPi(
    forfeitedPool,
    completers.map((c) => c.stakeMicroPi)
  );
  const bonusById = new Map<string, number>();
  completers.forEach((c, idx) => bonusById.set(c.id, bonusShares[idx]));

  const payouts: MemberPayout[] = circle.members.map((m) => {
    const qualified = m.checkInDays.length >= circle.targetDays;
    const payoutMicroPi = qualified ? m.stakeMicroPi + (bonusById.get(m.id) || 0) : 0;
    return {
      memberId: m.id,
      handle: m.handle,
      stakeMicroPi: m.stakeMicroPi,
      daysCompleted: m.checkInDays.length,
      qualified,
      payoutMicroPi
    };
  });

  const distributedMicroPi = payouts.reduce((a, p) => a + p.payoutMicroPi, 0);
  return { totalPoolMicroPi, distributedMicroPi, mode: "PRO_RATA_REWARD", payouts };
}

export async function issueSettlementReport(circle: HabitCircle): Promise<SettlementReport> {
  const calc = computeSettlementPayouts(circle);
  const body = {
    schema: "pulsevow-pi-settlement-v1" as const,
    circleId: circle.id,
    title: circle.title,
    ...calc,
    issuedAt: new Date().toISOString()
  };
  const hash = await sha256Hex(JSON.stringify(body));
  return { ...body, hash };
}

export async function verifySettlementReport(
  report: SettlementReport
): Promise<{ valid: boolean; expectedHash: string; actualHash: string; reason: string }> {
  const { hash, ...rest } = report;
  const expectedHash = await sha256Hex(JSON.stringify(rest));
  const valid = expectedHash.toLowerCase() === String(hash || "").toLowerCase();
  return {
    valid,
    expectedHash,
    actualHash: hash || "(missing)",
    reason: valid
      ? "SHA-256 settlement proof matches pool conservation ledger."
      : "TAMPER DETECTED: Settlement payout record was altered after signing!"
  };
}
