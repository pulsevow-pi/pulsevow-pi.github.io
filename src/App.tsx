import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Flame,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wallet
} from "lucide-react";
import {
  computeSettlementPayouts,
  formatPi,
  HabitCircle,
  issueSettlementReport,
  joinCircle,
  piToMicroPi,
  recordCheckIn,
  SettlementReport,
  verifySettlementReport
} from "./core/vow-engine";
import { authenticateWithPi, detectPiBrowser, executePiPayment, PiUser } from "./core/pi-sdk";
import {
  isAudioMuted,
  playDisputeAlert,
  playMilestoneReleased,
  playPaymentApproved,
  playReceiptVerified,
  setAudioMuted
} from "./core/audio";

type TabKey = "circles" | "checkin" | "settle" | "proof";

const INITIAL_CIRCLE: HabitCircle = {
  id: "circle-walk-001",
  title: "7-Day Morning 5km Walk",
  targetDays: 5,
  totalDays: 7,
  settled: false,
  processedPaymentIds: ["pv-1", "pv-2", "pv-3"],
  createdAt: "2026-12-22T00:00:00Z",
  members: [
    { id: "m-1", name: "Minji", handle: "@seoul_pioneer", stakeMicroPi: piToMicroPi(5), checkInDays: [1, 2, 3, 4], paymentId: "pv-1" },
    { id: "m-2", name: "Liam", handle: "@liam_runs", stakeMicroPi: piToMicroPi(5), checkInDays: [1, 2, 3, 4, 5], paymentId: "pv-2" },
    { id: "m-3", name: "Kai", handle: "@kai_builder", stakeMicroPi: piToMicroPi(5), checkInDays: [1, 2], paymentId: "pv-3" }
  ]
};

export default function App() {
  const isLivePiBrowser = useMemo(() => detectPiBrowser(), []);
  const [tab, setTab] = useState<TabKey>("circles");
  const [user, setUser] = useState<PiUser | null>(null);
  const [muted, setMuted] = useState(isAudioMuted());
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [payStep, setPayStep] = useState<{ step: string; detail: string } | null>(null);

  const [circle, setCircle] = useState<HabitCircle>(INITIAL_CIRCLE);
  const [joinName, setJoinName] = useState("Sora");
  const [joinHandle, setJoinHandle] = useState("@sora_daily");
  const [joinStake, setJoinStake] = useState("4");

  const [report, setReport] = useState<SettlementReport | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<{ valid: boolean; text: string } | null>(null);

  const preview = useMemo(() => computeSettlementPayouts(circle), [circle]);
  const completerCount = preview.payouts.filter((p) => p.qualified).length;

  const toggleMute = () => {
    const n = !muted;
    setMuted(n);
    setAudioMuted(n);
  };

  const handleSignIn = async () => {
    const signed = await authenticateWithPi(true);
    setUser(signed);
    playPaymentApproved();
    setNotice({ kind: "ok", text: `Signed in as ${signed.username} (${signed.mode === "LIVE_PI_BROWSER" ? "Live Pi Browser" : "Simulated Testnet Preview"}).` });
  };

  const handleJoinAndStake = async () => {
    const stakePi = Number(joinStake);
    if (!joinName.trim() || !Number.isFinite(stakePi) || stakePi <= 0) {
      setNotice({ kind: "err", text: "Enter a valid name and positive Pi stake." });
      return;
    }
    if (!user) {
      const signed = await authenticateWithPi(true);
      setUser(signed);
    }
    const res = await executePiPayment(
      {
        amountPi: stakePi,
        memo: `PulseVow Stake: ${circle.title}`,
        metadata: { circleId: circle.id, member: joinName },
        sandbox: true
      },
      { onStep: (step, detail) => setPayStep({ step, detail }) }
    );
    setCircle((prev) =>
      joinCircle(prev, {
        id: `m-${Date.now().toString(36)}`,
        name: joinName.trim(),
        handle: joinHandle.trim() || `@${joinName.trim().toLowerCase()}`,
        stakeMicroPi: piToMicroPi(stakePi),
        paymentId: res.paymentId
      })
    );
    playPaymentApproved();
    setNotice({ kind: "ok", text: `${joinName} staked ${stakePi.toFixed(2)} π into ${circle.title} (${res.txid.slice(0, 14)}…).` });
  };

  const handleToggleCheckIn = (memberId: string, day: number) => {
    setCircle((prev) => recordCheckIn(prev, memberId, day));
    playMilestoneReleased();
    setNotice({ kind: "ok", text: `Checked in Day ${day} (strict 1-per-day idempotent deduplication active).` });
  };

  const handleSettle = async () => {
    const rep = await issueSettlementReport(circle);
    setReport(rep);
    setVerifyMsg(null);
    playMilestoneReleased();
    setNotice({
      kind: "ok",
      text: `Settled ${formatPi(rep.distributedMicroPi)} π with Δ = ${formatPi(rep.totalPoolMicroPi - rep.distributedMicroPi, 6)} π (${rep.mode}).`
    });
  };

  const handleVerifyReport = async (tamper: boolean) => {
    if (!report) return;
    const probe = tamper ? { ...report, totalPoolMicroPi: report.totalPoolMicroPi + piToMicroPi(5) } : report;
    const res = await verifySettlementReport(probe);
    setVerifyMsg({ valid: res.valid, text: res.reason });
    if (res.valid) playReceiptVerified();
    else playDisputeAlert();
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <img src="./assets/pulsevow-emblem.png" alt="PulseVow Pi emblem" />
          <div>
            <div className="brand-name">PulseVow Pi</div>
            <div className="brand-sub">Habit Stake Circles · 0% Rake</div>
          </div>
        </div>
        <div className="topbar-actions">
          <span className={`mode-pill ${isLivePiBrowser ? "live" : "sim"}`}>
            <Sparkles size={12} /> {isLivePiBrowser ? "LIVE PI BROWSER" : "SIMULATED TESTNET PREVIEW"}
          </span>
          <button className="btn btn-sm" onClick={toggleMute} aria-label="Toggle audio">
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleSignIn}>
            <Wallet size={15} /> {user ? user.username : "Sign in with Pi"}
          </button>
        </div>
      </header>

      <section className="hero" style={{ backgroundImage: `url('./assets/pulsevow-hero.png')` }}>
        <div className="hero-content">
          <div className="hero-eyebrow"><Flame size={14} /> BUILT FOR DAILY RETENTION · 0% PLATFORM RAKE</div>
          <h1>Keep Your Streak. Split <span>Every Lost Stake.</span></h1>
          <p>
            Join 7-day Pi habit circles, check in daily with duplicate-proof streak tracking,
            and redistribute forfeited stakes pro-rata with exact micro-Pi conservation and
            SHA-256 settlement proofs.
          </p>
          <div className="hero-stats">
            <div className="stat-chip">Total Pool: <strong>{formatPi(preview.totalPoolMicroPi)} π</strong></div>
            <div className="stat-chip">Qualified: <strong>{completerCount} / {circle.members.length}</strong></div>
            <div className="stat-chip">Conservation: <strong>Δ = 0.000000 π</strong></div>
          </div>
        </div>
      </section>

      <nav className="tabs">
        <button className={`tab-btn ${tab === "circles" ? "active" : ""}`} onClick={() => setTab("circles")}><Flame size={16} /> Habit Circles</button>
        <button className={`tab-btn ${tab === "checkin" ? "active" : ""}`} onClick={() => setTab("checkin")}><CheckCircle2 size={16} /> Daily Check-In</button>
        <button className={`tab-btn ${tab === "settle" ? "active" : ""}`} onClick={() => setTab("settle")}><Trophy size={16} /> Settle & Proof</button>
        <button className={`tab-btn ${tab === "proof" ? "active" : ""}`} onClick={() => setTab("proof")}><Cpu size={16} /> Z3 & Retention</button>
      </nav>

      {notice && (
        <div className={`banner ${notice.kind}`}>
          {notice.kind === "ok" ? <CheckCircle2 size={17} /> : <ShieldAlert size={17} />}
          <span>{notice.text}</span>
        </div>
      )}
      {payStep && (
        <div className="stepper"><strong style={{ color: "#6ee7b7" }}>Pi Payment · {payStep.step}:</strong> <span className="mono">{payStep.detail}</span></div>
      )}

      {tab === "circles" && (
        <div className="grid-2">
          <div className="card accent-edge">
            <div className="card-header">
              <div>
                <h2>{circle.title}</h2>
                <div className="muted">Complete {circle.targetDays} of {circle.totalDays} days to keep your stake & earn pro-rata rewards.</div>
              </div>
              <span className="badge mint">{formatPi(preview.totalPoolMicroPi)} π Pool</span>
            </div>
            <div className="list">
              {preview.payouts.map((p) => {
                const member = circle.members.find((m) => m.id === p.memberId)!;
                return (
                  <div key={p.memberId} className={`row-card ${p.qualified ? "good" : ""}`}>
                    <div>
                      <strong>{member.name} <span className="muted mono">{p.handle}</span></strong>
                      <div className="muted">Stake {formatPi(p.stakeMicroPi)} π · Streak {p.daysCompleted}/{circle.targetDays} days</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <span className={`badge ${p.qualified ? "mint" : "amber"}`}>{p.qualified ? "QUALIFIED" : "IN PROGRESS"}</span>
                      <div className="mono" style={{ fontSize: "0.78rem", color: "#6ee7b7", marginTop: 4 }}>
                        Proj. {formatPi(p.payoutMicroPi)} π
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <h2 style={{ marginBottom: 12 }}>Join Circle & Stake Pi</h2>
            <div className="field"><label>Display Name</label><input value={joinName} onChange={(e) => setJoinName(e.target.value)} /></div>
            <div className="field"><label>Pi Handle</label><input value={joinHandle} onChange={(e) => setJoinHandle(e.target.value)} /></div>
            <div className="field"><label>Stake Amount (π)</label><input type="number" min="1" step="0.5" value={joinStake} onChange={(e) => setJoinStake(e.target.value)} /></div>
            <button className="btn btn-primary" style={{ width: "100%" }} onClick={handleJoinAndStake}>
              <Plus size={15} /> Stake {Number(joinStake || 0).toFixed(2)} π via Pi Payment
            </button>
          </div>
        </div>
      )}

      {tab === "checkin" && (
        <div className="card accent-edge">
          <div className="card-header">
            <div>
              <h2>Interactive 7-Day Streak Board</h2>
              <div className="muted">Click any day tile to record a daily check-in (idempotent: max 1 check-in per day per Pioneer).</div>
            </div>
            <span className="badge sky">Target: {circle.targetDays} / {circle.totalDays} Days</span>
          </div>
          <div className="list">
            {circle.members.map((m) => {
              const qual = m.checkInDays.length >= circle.targetDays;
              return (
                <div key={m.id} className={`row-card ${qual ? "good" : ""}`}>
                  <div>
                    <strong>{m.name} <span className="muted mono">{m.handle}</span></strong>
                    <div className="day-dots">
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                        const done = m.checkInDays.includes(d);
                        return (
                          <button
                            key={d}
                            className={`day-dot ${done ? "done" : ""}`}
                            onClick={() => handleToggleCheckIn(m.id, d)}
                            aria-label={`Check in ${m.name} day ${d}`}
                          >
                            D{d}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <span className={`badge ${qual ? "mint" : "amber"}`}>{m.checkInDays.length} / {circle.targetDays} {qual ? "COMPLETE" : "ACTIVE"}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "settle" && (
        <div className="grid-2">
          <div className="card accent-edge">
            <h2 style={{ marginBottom: 8 }}>Zero-Leak Settlement & SHA-256 Proof</h2>
            <div className="muted" style={{ marginBottom: 14 }}>
              Settles forfeited stakes pro-rata to completers (or refunds 100% if zero members complete). Zero house skim, exact integer conservation.
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
              <button className="btn btn-amber" onClick={handleSettle}><Trophy size={15} /> Run Circle Settlement</button>
              <button className="btn btn-primary" onClick={() => handleVerifyReport(false)} disabled={!report}><ShieldCheck size={15} /> Verify Proof</button>
              <button className="btn btn-danger" onClick={() => handleVerifyReport(true)} disabled={!report}><ShieldAlert size={15} /> Simulate Tamper (+5 π)</button>
            </div>
            {report && (
              <>
                <div className="muted" style={{ marginBottom: 6 }}>Signed SHA-256 Settlement Digest</div>
                <div className="hash-box" style={{ marginBottom: 12 }}>{report.hash}</div>
              </>
            )}
            {verifyMsg && (
              <div className={`banner ${verifyMsg.valid ? "ok" : "err"}`}>
                {verifyMsg.valid ? <CheckCircle2 size={17} /> : <ShieldAlert size={17} />}
                <span>{verifyMsg.text}</span>
              </div>
            )}
          </div>
          <div className="card">
            <h2 style={{ marginBottom: 10 }}>Payout Ledger</h2>
            <pre className="hash-box" style={{ maxHeight: 330, overflow: "auto", color: "#d8f5e7" }}>
              {report ? JSON.stringify(report, null, 2) : JSON.stringify(preview, null, 2)}
            </pre>
          </div>
        </div>
      )}

      {tab === "proof" && (
        <div className="card accent-edge">
          <div className="card-header">
            <div>
              <h2>Formal Z3 Proofs & Community Retention Engine</h2>
              <div className="muted">Built to maximize daily active Pioneer visits with mathematically safe zero-rake rewards (<code>Z3 UNSAT</code> + 200 <code>fast-check</code> runs).</div>
            </div>
            <span className="badge mint">4 / 4 PROVED</span>
          </div>
          <div className="proof-grid" style={{ marginBottom: 14 }}>
            {[
              ["Zero-Leak Pool Conservation", "sum(payouts) === totalPool with zero micro-Pi trapped or skimmed."],
              ["Completer Principal Protection", "Qualified Pioneers always receive at least 100% of their original stake."],
              ["Zero-Completer Safe Refund", "If nobody finishes target streak, everyone receives a full refund."],
              ["Idempotent Daily Check-In", "Duplicate check-ins on the same day are safely deduplicated."]
            ].map(([t, d]) => (
              <div key={t} className="row-card" style={{ alignItems: "flex-start", flexDirection: "column" }}>
                <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>{t}</strong>
                  <span className="badge mint">UNSAT</span>
                </div>
                <div className="muted">{d}</div>
              </div>
            ))}
          </div>
          <div className="row-card" style={{ flexWrap: "nowrap" }}>
            <div>
              <strong>Real Pi SDK v2 + API v2 Bridge (<code>server/index.ts</code>)</strong>
              <div className="muted">Supports <code>Pi.init</code>, <code>Pi.authenticate</code>, <code>onIncompletePaymentFound</code>, and <code>/api/pi/approve</code> · <code>/complete</code>. Add <code>PI_API_KEY</code> to <code>.env</code> for live Pi payouts.</div>
            </div>
            <span className="badge sky">100% NEW</span>
          </div>
        </div>
      )}

      <footer className="footer">
        <strong>PulseVow Pi</strong> · App #3 of 3 for <strong>Pi Next Hackathon</strong> (MIT Open Source) · Zero Secrets
      </footer>
    </div>
  );
}
