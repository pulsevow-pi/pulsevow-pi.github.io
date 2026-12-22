/**
 * PactPi Zero-Dependency Node HTTP Server — Pi Platform API v2 Bridge.
 *
 * When PI_API_KEY is configured in environment (.env, NEVER committed):
 *   Forwards /approve and /complete straight to https://api.minepi.com/v2/payments/{id}/...
 *   with header `Authorization: Key ${PI_API_KEY}`.
 *
 * When PI_API_KEY is unset (local dev / judge evaluation without keys):
 *   Runs cleanly in deterministic sandbox simulation mode with idempotent ledger tracking.
 */

import http from "node:http";
import { URL } from "node:url";

const PI_API_BASE = "https://api.minepi.com/v2/payments";

export interface PaymentRecord {
  paymentId: string;
  txid?: string;
  amountPi?: number;
  memo?: string;
  status: "APPROVED" | "COMPLETED" | "RECOVERED";
  mode: "LIVE_PI_API" | "SANDBOX_SIMULATION";
  updatedAt: string;
}

export function createPactPiServer(options?: { apiKey?: string; sandbox?: boolean }) {
  const apiKey = (options?.apiKey ?? process.env.PI_API_KEY ?? "").trim();
  const sandbox = options?.sandbox ?? (process.env.PI_SANDBOX !== "false");
  const ledger = new Map<string, PaymentRecord>();

  async function readJson(req: http.IncomingMessage): Promise<Record<string, unknown>> {
    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of req) {
      total += chunk.length;
      if (total > 64 * 1024) {
        throw new Error("Payload too large");
      }
      chunks.push(chunk as Buffer);
    }
    const raw = Buffer.concat(chunks).toString("utf8").trim();
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, unknown>;
  }

  function sendJson(res: http.ServerResponse, code: number, payload: Record<string, unknown>) {
    const body = JSON.stringify(payload);
    res.writeHead(code, {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(body);
  }

  async function callPiPlatform(pathSuffix: string, body?: Record<string, unknown>) {
    const res = await fetch(`${PI_API_BASE}${pathSuffix}`, {
      method: "POST",
      headers: {
        Authorization: `Key ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: body ? JSON.stringify(body) : undefined
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Pi Platform API ${res.status}: ${errText.slice(0, 200)}`);
    }
    return (await res.json()) as Record<string, unknown>;
  }

  return http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      sendJson(res, 204, {});
      return;
    }

    const url = new URL(req.url || "/", "http://localhost");
    try {
      if (req.method === "GET" && url.pathname === "/api/health") {
        sendJson(res, 200, {
          ok: true,
          service: "pactpi-api",
          mode: apiKey ? "LIVE_PI_API" : "SANDBOX_SIMULATION",
          sandbox,
          paymentsTracked: ledger.size
        });
        return;
      }

      if (req.method === "GET" && url.pathname === "/api/payments") {
        sendJson(res, 200, {
          ok: true,
          payments: Array.from(ledger.values())
        });
        return;
      }

      if (req.method === "POST" && url.pathname === "/api/pi/approve") {
        const body = await readJson(req);
        const paymentId = String(body.paymentId || "").trim();
        if (!paymentId || !/^[A-Za-z0-9_-]{4,80}$/.test(paymentId)) {
          sendJson(res, 400, { ok: false, error: "Invalid paymentId format." });
          return;
        }
        const existing = ledger.get(paymentId);
        if (existing) {
          sendJson(res, 200, { ok: true, idempotent: true, record: existing });
          return;
        }

        if (apiKey) {
          await callPiPlatform(`/${encodeURIComponent(paymentId)}/approve`);
        }
        const record: PaymentRecord = {
          paymentId,
          amountPi: Number(body.amountPi || 0),
          memo: String(body.memo || "").slice(0, 140),
          status: "APPROVED",
          mode: apiKey ? "LIVE_PI_API" : "SANDBOX_SIMULATION",
          updatedAt: new Date().toISOString()
        };
        ledger.set(paymentId, record);
        sendJson(res, 200, { ok: true, record });
        return;
      }

      if (req.method === "POST" && url.pathname === "/api/pi/complete") {
        const body = await readJson(req);
        const paymentId = String(body.paymentId || "").trim();
        const txid = String(body.txid || "").trim();
        if (!paymentId || !/^[A-Za-z0-9_-]{4,80}$/.test(paymentId)) {
          sendJson(res, 400, { ok: false, error: "Invalid paymentId format." });
          return;
        }
        if (!txid || txid.length < 4 || txid.length > 128) {
          sendJson(res, 400, { ok: false, error: "Invalid txid." });
          return;
        }
        const existing = ledger.get(paymentId);
        if (existing && existing.status === "COMPLETED") {
          sendJson(res, 200, { ok: true, idempotent: true, record: existing });
          return;
        }

        if (apiKey) {
          await callPiPlatform(`/${encodeURIComponent(paymentId)}/complete`, { txid });
        }
        const record: PaymentRecord = {
          paymentId,
          txid,
          amountPi: Number(body.amountPi ?? existing?.amountPi ?? 0),
          memo: existing?.memo,
          status: "COMPLETED",
          mode: apiKey ? "LIVE_PI_API" : "SANDBOX_SIMULATION",
          updatedAt: new Date().toISOString()
        };
        ledger.set(paymentId, record);
        sendJson(res, 200, { ok: true, record });
        return;
      }

      if (req.method === "POST" && url.pathname === "/api/pi/incomplete") {
        const body = await readJson(req);
        const paymentId = String(body.paymentId || "").trim();
        const txid = String(body.txid || "").trim();
        if (!paymentId || !/^[A-Za-z0-9_-]{4,80}$/.test(paymentId)) {
          sendJson(res, 400, { ok: false, error: "Invalid paymentId format." });
          return;
        }
        const existing = ledger.get(paymentId);
        if (existing && (existing.status === "COMPLETED" || existing.status === "RECOVERED")) {
          sendJson(res, 200, { ok: true, idempotent: true, record: existing });
          return;
        }
        if (apiKey && txid) {
          await callPiPlatform(`/${encodeURIComponent(paymentId)}/complete`, { txid });
        }
        const record: PaymentRecord = {
          paymentId,
          txid: txid || `recovered-${paymentId}`,
          amountPi: Number(body.amountPi || 0),
          memo: String(body.memo || "Recovered incomplete Pi payment").slice(0, 140),
          status: "RECOVERED",
          mode: apiKey ? "LIVE_PI_API" : "SANDBOX_SIMULATION",
          updatedAt: new Date().toISOString()
        };
        ledger.set(paymentId, record);
        sendJson(res, 200, { ok: true, record });
        return;
      }

      sendJson(res, 404, { ok: false, error: "Not found" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Internal server error";
      sendJson(res, 500, { ok: false, error: msg });
    }
  });
}

// Direct CLI execution: `npx tsx server/index.ts`
const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));
if (isMain) {
  const port = Number(process.env.PORT || 8787);
  const srv = createPactPiServer();
  srv.listen(port, () => {
    const mode = process.env.PI_API_KEY ? "LIVE_PI_API" : "SANDBOX_SIMULATION";
    console.log(`PactPi API listening on http://localhost:${port} (${mode})`);
  });
}
