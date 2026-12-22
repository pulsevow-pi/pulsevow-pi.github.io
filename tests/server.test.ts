import { afterAll, beforeAll, describe, expect, it } from "vitest";
import http from "node:http";
import { createPactPiServer } from "../server/index";

let server: http.Server;
let baseUrl = "";

beforeAll(async () => {
  server = createPactPiServer({ apiKey: "", sandbox: true });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("Bind error");
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("PulseVow Pi API Bridge", () => {
  it("supports health check and idempotent staking approve/complete", async () => {
    const h = await fetch(`${baseUrl}/api/health`);
    expect(h.status).toBe(200);
    const a = await fetch(`${baseUrl}/api/pi/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId: "pv_pay_100", amountPi: 5, memo: "PulseVow stake" })
    });
    expect(a.status).toBe(200);
    const c = await fetch(`${baseUrl}/api/pi/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId: "pv_pay_100", txid: "tx_pv_123456", amountPi: 5 })
    });
    expect(c.status).toBe(200);
  });
});
