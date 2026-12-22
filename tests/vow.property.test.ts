import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import {
  computeSettlementPayouts,
  HabitCircle,
  issueSettlementReport,
  joinCircle,
  piToMicroPi,
  recordCheckIn,
  verifySettlementReport
} from "../src/core/vow-engine";

describe("PulseVow Pi — Zero-Leak Pool Conservation & Settlement Proofs", () => {
  it("conserves exact micro-Pi and protects completer principal across 200 fuzzed circles", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            stake: fc.integer({ min: 100_000, max: 20_000_000 }),
            passed: fc.boolean()
          }),
          { minLength: 1, maxLength: 10 }
        ),
        (entries) => {
          const circle: HabitCircle = {
            id: "c-fuzz",
            title: "Fuzz Circle",
            targetDays: 5,
            totalDays: 7,
            settled: false,
            processedPaymentIds: [],
            createdAt: "2026-12-22T00:00:00Z",
            members: entries.map((e, idx) => ({
              id: `m-${idx}`,
              name: `P${idx}`,
              handle: `@p${idx}`,
              stakeMicroPi: e.stake,
              checkInDays: e.passed ? [1, 2, 3, 4, 5] : [1, 2],
              paymentId: `pay-${idx}`
            }))
          };
          const res = computeSettlementPayouts(circle);
          const sumOut = res.payouts.reduce((a, p) => a + p.payoutMicroPi, 0);
          const allQualifiedProtected = res.payouts.every((p) => !p.qualified || p.payoutMicroPi >= p.stakeMicroPi);
          return sumOut === res.totalPoolMicroPi && allQualifiedProtected;
        }
      ),
      { numRuns: 200 }
    );
  });

  it("enforces safe full refund when zero members complete target days", () => {
    let c: HabitCircle = {
      id: "c-zero",
      title: "Zero Completers",
      targetDays: 5,
      totalDays: 7,
      settled: false,
      processedPaymentIds: [],
      createdAt: "2026-12-22T00:00:00Z",
      members: []
    };
    c = joinCircle(c, { id: "a", name: "A", handle: "@a", stakeMicroPi: piToMicroPi(3), paymentId: "p1" });
    c = joinCircle(c, { id: "a", name: "A", handle: "@a", stakeMicroPi: piToMicroPi(3), paymentId: "p1" }); // replay
    expect(c.members.length).toBe(1);
    c = joinCircle(c, { id: "b", name: "B", handle: "@b", stakeMicroPi: piToMicroPi(4), paymentId: "p2" });
    c = recordCheckIn(c, "a", 1);
    c = recordCheckIn(c, "a", 1); // dup day
    expect(c.members[0].checkInDays).toEqual([1]);

    const res = computeSettlementPayouts(c);
    expect(res.mode).toBe("SAFE_FULL_REFUND");
    expect(res.payouts[0].payoutMicroPi).toBe(piToMicroPi(3));
    expect(res.payouts[1].payoutMicroPi).toBe(piToMicroPi(4));
  });

  it("detects tampered settlement reports via SHA-256", async () => {
    const circle: HabitCircle = {
      id: "c-sig",
      title: "Morning Walk",
      targetDays: 5,
      totalDays: 7,
      settled: false,
      processedPaymentIds: ["p1"],
      createdAt: "2026-12-22T00:00:00Z",
      members: [{ id: "m1", name: "Minji", handle: "@minji", stakeMicroPi: piToMicroPi(5), checkInDays: [1, 2, 3, 4, 5], paymentId: "p1" }]
    };
    const rep = await issueSettlementReport(circle);
    expect((await verifySettlementReport(rep)).valid).toBe(true);
    const bad = await verifySettlementReport({ ...rep, totalPoolMicroPi: rep.totalPoolMicroPi + 100 });
    expect(bad.valid).toBe(false);
  });
});
